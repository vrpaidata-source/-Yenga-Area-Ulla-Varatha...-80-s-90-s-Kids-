/* YAU MUSIC: song library + user upload (original-copy tick) + admin approval
   Needs: yau_songs_setup.sql run pannirukkanum. dashboard.html-la yau-daily.js-ku keezha load aagum. */
(()=>{
const $=id=>document.getElementById(id),sb=()=>window.__sb;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okUrl=u=>/^(https:\/\/|blob:)/.test(u||'');
const COLS='id,title,movie,music_director,year,audio_url,uploader_name,status,confirmed_at,reject_reason,created_at';
let picked=null,A=new Audio(),playBtn=null;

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
.ys-rs small{display:block;opacity:.8}.ys-rs .t{flex:1;min-width:0}.ys-rs button{border:0;background:none;color:#fff;font-size:1.1rem}`;
document.head.appendChild(st);

/* ---------- helpers ---------- */
function modal(html){document.querySelector('.ys-ov')?.remove();const m=document.createElement('div');m.className='ys-ov';
 m.innerHTML='<div class="ys-box"><button class="ys-x" aria-label="Close">×</button>'+html+'</div>';
 m.onclick=e=>{if(e.target===m||e.target.classList.contains('ys-x')){A.pause();m.remove()}};document.body.appendChild(m);return m}
function play(url,btn){if(!okUrl(url))return;if(playBtn===btn&&!A.paused){A.pause();btn.textContent='▶';return}
 if(playBtn)playBtn.textContent='▶';playBtn=btn;A.onloadedmetadata=null;A.ontimeupdate=null;A.src=url;A.play().catch(()=>{});btn.textContent='⏸';A.onended=()=>{btn.textContent='▶'}}
const CLIP=20,fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function playClip(url,btn,start){if(!okUrl(url))return;start=+start||0;
 if(playBtn===btn&&!A.paused){A.pause();btn.textContent='▶';return}
 if(playBtn)playBtn.textContent='▶';playBtn=btn;A.onloadedmetadata=()=>{A.currentTime=start;A.play().catch(()=>{})};
 A.ontimeupdate=()=>{if(A.currentTime>=start+CLIP){A.pause();btn.textContent='▶'}};A.onended=()=>{btn.textContent='▶'};A.src=url;btn.textContent='⏸'}
const meta=s=>esc([s.movie,s.music_director,s.year].filter(Boolean).join(' · '));
const credit=s=>'Uploaded by '+esc(s.uploader_name||'Member');

/* ---------- selected song under composer ---------- */
function renderSel(){['ysSel','ysSel2'].forEach(id=>{const d=$(id);if(!d)return;
 d.innerHTML=picked?'<div class="ys-sel">🎵<div class="t"><b>'+esc(picked.title)+'</b><small>'+meta(picked)+'<br>'+credit(picked)+(picked.start!=null?'<br>✂ '+fmt(picked.start)+' → '+fmt(picked.start+CLIP):'')+'</small></div><button type="button" class="ysc" aria-label="Cut again">✂</button><button type="button" class="ysx" aria-label="Remove song">✕</button></div>':'';
 if(picked){d.querySelector('.ysx').onclick=clearSong;d.querySelector('.ysc').onclick=()=>openTrim(picked)}})}
function clearSong(){picked=null;window.__songId=null;window.__songStart=0;renderSel()}
window.yauSongClear=clearSong;

/* ---------- picker modal ---------- */
function openPicker(){const m=modal('<h2>🎵 YAU MUSIC Library</h2><div id="ysBody"></div>');library(m.querySelector('#ysBody'))}

function pick(s){openTrim(s)}
function openTrim(s){A.pause();
 const m=modal('<h2>✂️ 20 sec cut</h2><p style="margin:0 0 10px;font-weight:700">'+esc(s.title)+'<small style="display:block;font-weight:500;color:var(--muted)">'+meta(s)+'</small></p><div class="ys-f"><div id="ytBar" style="height:12px;border-radius:99px;background:var(--line)"></div><input type="range" id="ytR" min="0" max="0" step="0.5" value="0" disabled><div class="ys-msg" id="ytT" style="color:var(--ink)">Full song load aagudhu…</div><div style="display:flex;gap:8px"><button class="btn secondary" id="ytP" type="button" disabled style="flex:1">▶ Preview</button><button class="btn" id="ytA" type="button" disabled style="flex:1">Apply</button></div></div>');
 const au=new Audio(),r=$('ytR'),T=$('ytT'),P=$('ytP'),Ap=$('ytA'),bar=$('ytBar');let dur=0,start=+s.start||0;
 m.addEventListener('click',e=>{if(e.target===m||e.target.classList.contains('ys-x'))au.pause()});
 function ui(){start=+r.value;const end=Math.min(dur,start+CLIP),a=dur?start/dur*100:0,b=dur?end/dur*100:100;
  bar.style.background='linear-gradient(to right,var(--line) '+a+'%,var(--teal) '+a+'%,var(--teal) '+b+'%,var(--line) '+b+'%)';
  T.textContent='✂ '+fmt(start)+' → '+fmt(end)+'   (song '+fmt(dur)+')'}
 au.preload='auto';au.onloadedmetadata=()=>{dur=au.duration||0;const mx=Math.max(0,Math.floor((dur-CLIP)*2)/2);r.max=mx;r.value=Math.min(start,mx);r.disabled=mx===0;P.disabled=false;Ap.disabled=false;ui();if(mx===0)T.textContent+=' · Song 20 sec ku kammi, full song use aagum'};
 au.onerror=()=>{T.textContent='Song load aagala'};au.src=s.audio_url;
 const stop=()=>{au.pause();P.textContent='▶ Preview'};
 au.ontimeupdate=()=>{if(au.currentTime>=start+CLIP)stop()};au.onended=stop;
 P.onclick=()=>{if(!au.paused){stop();return}au.currentTime=start;au.play().catch(()=>{});P.textContent='⏸ Stop'};
 r.oninput=()=>{ui();if(!au.paused)au.currentTime=start};
 Ap.onclick=()=>{au.pause();commit(Object.assign({},s,{start}),start)}}
function commit(s,start){picked=s;window.__songId=s.local?null:s.id;window.__songStart=start;A.pause();renderSel();document.querySelector('.ys-ov')?.remove();const pg=$('ysLib');if(pg){pg.remove();document.body.style.overflow=''}}
async function library(body){body.innerHTML='<div id="ysLB"></div><div id="ysMine"></div>';libList($('ysLB'),'Select');mineList($('ysMine'))}
function libList(box,label){
 box.innerHTML='<input class="ys-search" placeholder="Song / movie / music director தேடுங்க"><div class="ysl">Loading…</div>';
 const q=box.querySelector('input'),list=box.querySelector('.ysl');let t;
 async function load(){const k=q.value.trim().replace(/[%_,()]/g,' ');
  let r=sb().from('yau_songs').select(COLS).eq('status','approved').order('created_at',{ascending:false}).limit(40);
  if(k)r=r.or('title.ilike.%'+k+'%,movie.ilike.%'+k+'%,music_director.ilike.%'+k+'%');
  const d=await r;if(d.error){list.textContent='Library load failed';return}
  list.innerHTML=d.data.length?d.data.map(s=>'<div class="ys-row"><button data-p aria-label="Play">▶</button><div class="t"><b>'+esc(s.title)+'</b><small>'+meta(s)+'<br>'+credit(s)+'</small></div><button class="go" data-s>'+(label==='Select'?'Select':'Post-la use')+'</button></div>').join(''):'<p class="ys-msg">Song innum illa. Mela upload pannunga.</p>';
  list.querySelectorAll('.ys-row').forEach((row,i)=>{const s=d.data[i];row.querySelector('[data-p]').onclick=e=>play(s.audio_url,e.target);row.querySelector('[data-s]').onclick=()=>pick(s)})}
 q.oninput=()=>{clearTimeout(t);t=setTimeout(load,300)};load();box._reload=load}
async function mineList(box){
 const u=(await sb().auth.getUser()).data.user;
 const r=await sb().from('yau_songs').select(COLS).eq('uploader_id',u.id).in('status',['pending','rejected','removed']).order('created_at',{ascending:false}).limit(10);
 box.innerHTML=r.data&&r.data.length?'<h3 style="margin:16px 0 0">என் uploads</h3>'+r.data.map(s=>'<div class="ys-row"><div class="t"><b>'+esc(s.title)+'</b><small>'+meta(s)+'</small>'+(s.reject_reason?'<small>Reason: '+esc(s.reject_reason)+'</small>':'')+'</div><span class="ys-pill '+s.status+'">'+({pending:'Admin review-la',rejected:'Reject',removed:'Removed'}[s.status]||s.status)+'</span></div>').join(''):''}

/* ---------- YAU MUSIC Library page: its own song-post tool ---------- */
function openLibrary(){$('ysLib')?.remove();
 const p=document.createElement('div');p.id='ysLib';p.className='ys-page';
 p.innerHTML='<div class="ys-ph"><button id="ysBack" aria-label="Back">←</button><b>🎵 YAU MUSIC Library</b></div><div class="ys-pb"><section class="card"><h2>＋ என் song (phone folder)</h2><div id="ysUp"></div></section><section class="card"><div id="ysMine2"></div></section><section class="card"><h2>🎶 Library</h2><div id="ysLB2"></div></section></div>';
 document.body.appendChild(p);document.body.style.overflow='hidden';
 $('ysBack').onclick=()=>{A.pause();p.remove();document.body.style.overflow=''};
 uploadForm($('ysUp'),()=>mineList($('ysMine2')));libList($('ysLB2'),'Use');mineList($('ysMine2'))}

/* ---------- own song from phone folder: pick -> 20 sec cut (ticks come in Preview) ---------- */
function uploadForm(body){
 const yrs=[];for(let y=1980;y<=1999;y++)yrs.push('<option>'+y+'</option>');
 body.innerHTML='<div class="ys-f"><label>Song file (mp3 / m4a, 10MB வரை)<input type="file" id="ysFile" accept="audio/*,.mp3,.m4a"></label>'
 +'<label>Song title<input type="text" id="ysT" maxlength="100"></label><label>Original movie / album<input type="text" id="ysM" maxlength="100"></label>'
 +'<label>Music director<input type="text" id="ysD" maxlength="80"></label><label>Year<select id="ysY"><option value="">Select</option>'+yrs.join('')+'</select></label>'
 +'<button class="btn" id="ysGo" type="button" disabled>✂ Next: 20 sec cut</button><p class="ys-msg" id="ysMsg"></p>'
 +'<p class="ys-msg" style="color:var(--muted)">"Original copy" tick Preview-la varum. Library-ku kodukka tick pannina, Admin approve pannadhum yaarum use pannalam.</p></div>';
 const g=['ysFile','ysT','ysM','ysD','ysY'].map($),go=$('ysGo'),msg=$('ysMsg');
 const check=()=>{go.disabled=!(g[0].files[0]&&g[1].value.trim()&&g[2].value.trim()&&g[3].value.trim()&&g[4].value)};
 g.forEach(x=>{x.oninput=check;x.onchange=check});
 go.onclick=()=>{const f=g[0].files[0];msg.className='ys-msg err';
  if(!/^audio\//.test(f.type)&&!/\.(mp3|m4a)$/i.test(f.name)){msg.textContent='Audio file mattum';return}
  if(f.size>10*1024*1024){msg.textContent='File 10MB-ku keezha irukkanum';return}
  msg.textContent='';openTrim({local:true,file:f,title:g[1].value.trim(),movie:g[2].value.trim(),music_director:g[3].value.trim(),year:+g[4].value,audio_url:URL.createObjectURL(f),uploader_name:'You'})}}

/* ---------- song chip on feed posts ---------- */
let ft;async function decorate(){const F=$('feed');if(!F||!sb())return;
 const arts=[...F.querySelectorAll('article.post[data-id]:not([data-ys])')];if(!arts.length)return;arts.forEach(a=>a.dataset.ys=1);
 const p=await sb().from('posts').select('id,song_id,song_start').in('id',arts.map(a=>a.dataset.id)).not('song_id','is',null);if(!p.data||!p.data.length)return;
 const s=await sb().from('yau_songs').select(COLS).in('id',[...new Set(p.data.map(x=>x.song_id))]);const M={};(s.data||[]).forEach(x=>M[x.id]=x);
 p.data.forEach(x=>{const song=M[x.song_id],art=F.querySelector('article.post[data-id="'+x.id+'"]');if(!song||!art||art.querySelector('.ys-chip'))return;
  const c=document.createElement('div');c.className='ys-chip';
  c.innerHTML='<button aria-label="Play">▶</button><div class="t"><b>🎵 '+esc(song.title)+'</b><small>'+meta(song)+'<br>'+credit(song)+'</small></div><button aria-label="Report song" title="Report">⚠</button>';
  const [pb,rb]=c.querySelectorAll('button');pb.onclick=()=>playClip(song.audio_url,pb,x.song_start);
  rb.onclick=async()=>{const r=prompt('Indha song-ku enna problem? (copyright / vera)');if(r===null)return;const q=await sb().from('song_reports').insert({song_id:song.id,reason:r.slice(0,300)});alert(q.error?(q.error.code==='23505'?'Already report pannittinga':q.error.message):'Report anuppiyachu. Admin paarpaar.')};
  const after=art.querySelector('.postactions');after?art.insertBefore(c,after):art.appendChild(c)})}

/* ---------- song in Reel: video muted, song plays while the card is on screen ---------- */
const R=new Audio();R.loop=true;let rmute=false,SONGM={};
function reelHook(S,P){
 const io=new IntersectionObserver(es=>es.forEach(e=>{const c=e.target,s=SONGM[c.dataset.song];if(!s)return;
  if(e.isIntersecting){A.pause();const st=+c.dataset.ss||0;R.onloadedmetadata=()=>{R.currentTime=st};R.ontimeupdate=()=>{if(R.currentTime>=st+CLIP)R.currentTime=st};R.src=s.audio_url;R.muted=rmute;R.play().catch(()=>{});const v=c.querySelector('video');if(v)v.muted=true}
  else if(R._c===c){R.pause()}if(e.isIntersecting)R._c=c}),{root:S,threshold:.65});
 async function deco(){const cards=[...S.querySelectorAll('.frc[data-id]:not([data-ys])')];if(!cards.length)return;cards.forEach(c=>c.dataset.ys=1);
  const p=await sb().from('posts').select('id,song_id,song_start').in('id',cards.map(c=>c.dataset.id)).not('song_id','is',null);if(!p.data||!p.data.length)return;
  const q=await sb().from('yau_songs').select(COLS).in('id',[...new Set(p.data.map(x=>x.song_id))]);(q.data||[]).forEach(x=>SONGM[x.id]=x);
  p.data.forEach(x=>{const s=SONGM[x.song_id],c=S.querySelector('.frc[data-id="'+x.id+'"]');if(!s||!c||!okUrl(s.audio_url))return;c.dataset.song=s.id;c.dataset.ss=x.song_start||0;
   const d=document.createElement('div');d.className='ys-rs';d.innerHTML='<span>🎵</span><div class="t"><b>'+esc(s.title)+'</b><small>'+meta(s)+' · '+credit(s)+'</small></div><button aria-label="Mute song">'+(rmute?'🔇':'🔊')+'</button>';
   d.querySelector('button').onclick=e=>{rmute=!rmute;R.muted=rmute;S.querySelectorAll('.ys-rs button').forEach(b=>b.textContent=rmute?'🔇':'🔊')};c.appendChild(d);
   const v=c.querySelector('video');if(v)v.addEventListener('volumechange',()=>{if(!v.muted)v.muted=true});io.observe(c)})}
 let t;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(deco,150)}).observe(S,{childList:true});deco();
 if(P)new MutationObserver(()=>{if(!P.classList.contains('open'))R.pause()}).observe(P,{attributes:true,attributeFilter:['class']})}
const rw=setInterval(()=>{const S=$('frS');if(S&&sb()){clearInterval(rw);reelHook(S,$('frP'))}},800);

/* ---------- Create page: photo colour tool, Preview, Send ---------- */
const ED={f:null,img:null,v:{b:0,c:0,s:0,w:0}},PRE={Original:[0,0,0,0],Warm:[5,5,10,35],Cool:[0,5,0,-35],'B&W':[0,10,-100,0],Vivid:[5,15,40,0]};
function adjust(x,w,h,v){const d=x.getImageData(0,0,w,h),a=d.data,B=v.b*2.55,C=v.c*2.55,f=(259*(C+255))/(255*(259-C)),S=1+v.s/100,W=v.w*.6;
 for(let i=0;i<a.length;i+=4){let r=a[i],g=a[i+1],b=a[i+2];r=f*(r-128)+128+B;g=f*(g-128)+128+B;b=f*(b-128)+128+B;
  const y=.299*r+.587*g+.114*b;r=y+(r-y)*S;g=y+(g-y)*S;b=y+(b-y)*S;r+=W;b-=W;
  a[i]=r<0?0:r>255?255:r;a[i+1]=g<0?0:g>255?255:g;a[i+2]=b<0?0:b>255?255:b}
 x.putImageData(d,0,0)}
let raf;function draw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const cv=$('ysCv');if(!cv||!ED.img)return;const sc=Math.min(1,540/ED.img.width);cv.width=Math.round(ED.img.width*sc);cv.height=Math.round(ED.img.height*sc);
 const x=cv.getContext('2d');x.drawImage(ED.img,0,0,cv.width,cv.height);adjust(x,cv.width,cv.height,ED.v);'bcsw'.split('').forEach(k=>{const e=$('ysv_'+k);if(e)e.textContent=ED.v[k]})})}
function buildEd(){const box=$('ysEd');
 box.innerHTML='<canvas id="ysCv" style="width:100%;border-radius:14px;background:#000"></canvas><div class="ys-chips">'+Object.keys(PRE).map(k=>'<button type="button" data-pre="'+esc(k)+'">'+esc(k)+'</button>').join('')+'</div>'
 +[['b','Brightness',-50,50],['c','Contrast',-50,50],['s','Saturation',-100,100],['w','Warmth',-50,50]].map(x=>'<label class="ys-sl"><span>'+x[1]+' <b id="ysv_'+x[0]+'">0</b></span><input type="range" data-k="'+x[0]+'" min="'+x[2]+'" max="'+x[3]+'" value="0"></label>').join('');
 box.querySelectorAll('[data-k]').forEach(i=>i.oninput=()=>{ED.v[i.dataset.k]=+i.value;draw()});
 box.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>{const p=PRE[b.dataset.pre];'bcsw'.split('').forEach((k,j)=>{ED.v[k]=p[j];box.querySelector('[data-k="'+k+'"]').value=p[j]});draw()})}
function edSync(){const f=window.YAU&&YAU.create&&YAU.create.file,box=$('ysEd');if(!box)return;
 if(!f||!/^image\//.test(f.type)||/gif/.test(f.type)){box.innerHTML='';ED.f=null;return}
 const im=$('crPrev')&&$('crPrev').querySelector('img');if(im)im.style.display='none';
 if(ED.f===f&&box.firstChild)return;ED.f=f;ED.v={b:0,c:0,s:0,w:0};const img=new Image();img.onload=()=>{ED.img=img;buildEd();draw()};img.src=URL.createObjectURL(f)}
const edDirty=()=>!!(ED.f&&ED.img&&(ED.v.b||ED.v.c||ED.v.s||ED.v.w));
async function bake(){const sc=Math.min(1,1080/Math.max(ED.img.width,ED.img.height)),cv=document.createElement('canvas');cv.width=Math.round(ED.img.width*sc);cv.height=Math.round(ED.img.height*sc);
 const x=cv.getContext('2d');x.drawImage(ED.img,0,0,cv.width,cv.height);adjust(x,cv.width,cv.height,ED.v);
 const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.88));return new File([blob],(ED.f.name.replace(/\.[^.]+$/,'')||'photo')+'.jpg',{type:'image/jpeg'})}

async function saveLocal(s,donate,msg){if(s.savedId)return s.savedId;
 const u=(await sb().auth.getUser()).data.user,esq=x=>x.replace(/[%_\\]/g,'\\$&');
 if(donate){const d=await sb().from('yau_songs').select('id').ilike('title',esq(s.title)).ilike('movie',esq(s.movie)).eq('status','approved').limit(1);if(d.data&&d.data[0])throw Error('Indha song already YAU MUSIC library-la irukku. Library-la irundhu select pannunga.')}
 msg.textContent='Song upload aagudhu…';const f=s.file,ext=(f.name.split('.').pop()||'mp3').replace(/[^a-z0-9]/gi,''),path=u.id+'/'+Date.now()+'.'+ext;
 const up=await sb().storage.from('songs').upload(path,f,{upsert:false,contentType:f.type||'audio/mpeg',cacheControl:'31536000'});if(up.error)throw up.error;
 const url=sb().storage.from('songs').getPublicUrl(path).data.publicUrl;
 const ins=await sb().from('yau_songs').insert({title:s.title,movie:s.movie,music_director:s.music_director,year:s.year,audio_url:url,audio_path:path,uploader_id:u.id,status:donate?'pending':'personal',original_confirmed:true}).select('id').single();
 if(ins.error){await sb().storage.from('songs').remove([path]);throw ins.error}
 s.savedId=ins.data.id;return s.savedId}

function openPreview(orig){const C=YAU.create,s=picked,loc=!!s.local,f=C.file;let media='';
 if(f&&/^image\//.test(f.type)){const cv=$('ysCv');media='<img alt="" style="width:100%;max-height:260px;object-fit:contain;border-radius:12px;background:#000" src="'+(cv&&ED.f===f?cv.toDataURL('image/jpeg',.7):URL.createObjectURL(f))+'">'}
 else if(f&&/^video\//.test(f.type))media='<video src="'+URL.createObjectURL(f)+'" muted playsinline controls style="width:100%;max-height:260px;border-radius:12px;background:#000"></video>';
 const chip='<div class="ys-sel" style="margin:10px 0"><button type="button" id="ypPlay" aria-label="Play">▶</button><div class="t"><b>🎵 '+esc(s.title)+'</b><small>Original: '+meta(s)+'<br>'+credit(s)+'<br>✂ '+fmt(s.start||0)+' → '+fmt((s.start||0)+CLIP)+'</small></div></div>';
 const ticks=loc?'<label class="ys-tick"><input type="checkbox" id="ypOk"><span>இந்த song-ஓட <b>original copy என்கிட்ட இருக்கு</b>. Upload பண்ண எனக்கு உரிமை உண்டு. தவறான தகவலுக்கு நானே பொறுப்பு.</span></label>'
  +'<label class="ys-tick" style="border-color:var(--line);background:#f6faf9"><input type="checkbox" id="ypDon"><span><b>YAU MUSIC library-ku koduthuten.</b> Admin approve pannina vera users use pannalam.</span></label>'
  +'<p class="ys-msg" style="color:var(--ink);background:#fff8e4;border:1px solid var(--gold);border-radius:12px;padding:8px 10px;font-weight:500">Library-ku koduthal account delete pannaalum indha song library-la irukkum. Tick pannala na song indha post-oda mattum; post / account delete pannina song-um poidum.</p>'
  :'<p class="ys-msg" style="color:var(--ink)">✔ YAU MUSIC library song. Tick thevai illa. Song name, "Uploaded by '+esc(s.uploader_name||'Member')+'" and original credit post-la thaana varum.</p>';
 const m=modal('<h2>👀 Preview</h2>'+media+chip+'<label class="ys-f"><span style="font-weight:600;font-size:.88rem">Post vakkiyam</span><textarea id="ypCap" rows="2" maxlength="3000" style="padding:10px;border:1.5px solid var(--line);border-radius:12px;font-size:16px;background:#f6faf9;width:100%;resize:none">'+esc($('crTxt').value)+'</textarea></label>'+ticks
  +'<button class="btn" id="ypGo" type="button" style="width:100%;margin-top:10px"'+(loc?' disabled':'')+'>Send ('+esc(($('crAud')&&$('crAud').textContent||'Public').replace(/[▾]/g,'').trim())+')</button><p class="ys-msg" id="ypM"></p><p class="ys-msg" style="color:var(--muted)">Post send aanavudane theriyum.'+(loc?' Library-ku kudutha song admin approve pannina library-la varum.':'')+'</p>');
 const ok=$('ypOk'),go=$('ypGo'),msg=$('ypM');if(ok)ok.onchange=()=>{go.disabled=!ok.checked};
 $('ypPlay').onclick=e=>playClip(s.audio_url,e.target,s.start);
 m.addEventListener('click',e=>{if(e.target===m||e.target.classList.contains('ys-x'))A.pause()});
 go.onclick=async()=>{if(loc&&!ok.checked)return;go.disabled=true;msg.className='ys-msg';msg.textContent='Sending…';
  try{A.pause();window.__songId=loc?await saveLocal(s,$('ypDon').checked,msg):s.id;window.__songStart=s.start||0;
   if(edDirty())C.file=await bake();$('crTxt').value=$('ypCap').value;m.remove();orig()}
  catch(e){msg.className='ys-msg err';msg.textContent=e.message||'Send aagala';go.disabled=false}}}
function hookCreate(){const C=YAU.create,orig=C.post.bind(C);
 $('crGo').onclick=async()=>{const t=$('crTxt').value.trim();
  if(!picked||(!t&&!C.file)){try{if(!picked&&edDirty())C.file=await bake()}catch(_){}return orig()}
  openPreview(orig)}}

window.yauOpenLibrary=openLibrary;
/* Create page: show the chosen song under the text box too */
const cw=setInterval(()=>{const crb=document.querySelector('#crPage .crb');if(!crb||!window.YAU||!YAU.create||!$('crGo'))return;clearInterval(cw);
 const ed=document.createElement('div');ed.id='ysEd';crb.appendChild(ed);const d=document.createElement('div');d.id='ysSel2';crb.appendChild(d);renderSel();hookCreate();
 new MutationObserver(edSync).observe($('crPrev'),{childList:true})},700);
/* ---------- boot ---------- */
const boot=setInterval(async()=>{const pf=$('postFile');if(!pf||!sb()||$('app')?.classList.contains('hidden'))return;clearInterval(boot);
 const lab=pf.closest('label')||pf,btn=document.createElement('button');btn.type='button';btn.id='ysAdd';btn.className='btn secondary';btn.style.cssText='margin:8px 0 0';btn.textContent='🎵 Add song';btn.onclick=openPicker;
 const sel=document.createElement('div');sel.id='ysSel';lab.after(btn,sel);
 $('createPost').addEventListener('click',e=>{if(picked&&picked.local&&!window.__songId){e.stopImmediatePropagation();e.preventDefault();$('status').textContent='Own song-oda post panna Create page-la Preview / Send use pannunga'}},true);
 new MutationObserver(()=>{clearTimeout(ft);ft=setTimeout(decorate,150)}).observe($('feed'),{childList:true,subtree:true});decorate();
},500);
})();
