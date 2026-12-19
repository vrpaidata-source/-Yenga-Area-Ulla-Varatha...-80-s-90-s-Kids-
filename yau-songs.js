/* YAU MUSIC v5 (every uploaded song = 20 sec compressed clip only, donated too).
   YAU MUSIC v4 (crop 9:16/16:9/free, scrolling 20s cut, minimal ticks, donated-by credit).
   YAU MUSIC v3 (flow: IMAGE -> Edit page [colour names + Add song + Preview] -> Preview page [ticks + Send]).
   YAU MUSIC v2: song library + user upload (original-copy tick) + admin approval
   v2: photo+VIDEO colour tool with song buttons inside, cut -> auto Preview, audience (Public/Friends/Followers/Only me),
       song details under username, tap photo/video = song play, upload-time compress (storage + egress save)
   Needs: yau_songs_setup.sql run pannirukkanum. dashboard.html-la yau-daily.js-ku keezha load aagum. */
(()=>{
const $=id=>document.getElementById(id),sb=()=>window.__sb;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okUrl=u=>/^(https:\/\/|blob:)/.test(u||'');
const COLS='id,title,movie,music_director,year,audio_url,audio_path,uploader_name,status,confirmed_at,reject_reason,created_at,rttl';
 async function signSong(s){if(!s)return s;if(s.audio_path){const r=await sb().storage.from('songs').createSignedUrl(s.audio_path,3600);s.audio_url=!r.error&&r.data?.signedUrl?r.data.signedUrl:'';}return s;}
let picked=null,A=new Audio(),playBtn=null,ORIG=null;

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

/* ---------- helpers ---------- */
function modal(html){document.querySelector('.ys-ov')?.remove();const m=document.createElement('div');m.className='ys-ov';
 m.innerHTML='<div class="ys-box"><button class="ys-x" aria-label="Close">×</button>'+html+'</div>';
 m.onclick=e=>{if(e.target===m||e.target.classList.contains('ys-x')){A.pause();toneStop();m.remove()}};document.body.appendChild(m);return m}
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


/* ---------- selected song under composer ---------- */
function renderSel(){['ysSel','ysSel2','ysSel3'].forEach(id=>{const d=$(id);if(!d)return;
 d.innerHTML=picked?'<div class="ys-sel">'+(picked.rttl?'🎹':'🎵')+'<div class="t"><b>'+esc(picked.title)+'</b><small>'+meta(picked)+'<br>'+credit(picked)+(picked.start!=null&&!picked.rttl?'<br>✂ '+fmt(picked.start)+' → '+fmt(picked.start+LEN(picked)):'')+'</small></div>'+(picked.rttl?'':'<button type="button" class="ysc" aria-label="Cut again">✂</button>')+'<button type="button" class="ysx" aria-label="Remove song">✕</button></div>':'';
 if(picked){d.querySelector('.ysx').onclick=clearSong;const cb=d.querySelector('.ysc');if(cb)cb.onclick=()=>openTrim(picked)}})}
function clearSong(){picked=null;window.__songId=null;window.__songStart=0;renderSel()}
window.yauSongClear=clearSong;

/* ---------- picker modal ---------- */
function openPicker(){const m=modal('<h2>🎵 YAU MUSIC Library</h2><div id="ysBody"></div>');library(m.querySelector('#ysBody'))}

function pick(s){s.rttl?commit(s,0):openTrim(s)}
const PXS=12;
async function peaksOf(file,n){try{const AC=window.AudioContext||window.webkitAudioContext,ac=new AC(),b=await ac.decodeAudioData(await file.arrayBuffer());try{ac.close()}catch(_){}
 const d=b.getChannelData(0),k=Math.max(1,Math.floor(d.length/n)),out=new Float32Array(n);let mx=0;
 for(let i=0;i<n;i++){let m=0;for(let j=i*k;j<(i+1)*k&&j<d.length;j+=Math.max(1,k>>6)){const a=Math.abs(d[j]);if(a>m)m=a}out[i]=m;if(m>mx)mx=m}
 if(mx)for(let i=0;i<n;i++)out[i]/=mx;return out}catch(_){return null}}
function openTrim(s){A.pause();
 const m=modal('<h2>✂️ 20 sec cut</h2><p style="margin:0 0 10px;font-weight:700">'+esc(s.title)+'<small style="display:block;font-weight:500;color:var(--muted)">'+meta(s)+'</small></p><div class="ys-f"><div class="ys-wvw"><div class="ys-wv" id="ywV"><canvas id="ywC" height="84" style="display:block;height:84px"></canvas></div><div class="ys-hl" id="ywH"></div></div><div class="ys-msg" id="ytT" style="color:var(--ink)">Song load aagudhu…</div><div class="ys-chips" id="ytL">'+[5,10,15,20].map(n=>'<button type="button" data-l="'+n+'">'+n+' sec</button>').join('')+'</div><div style="display:flex;gap:8px"><button class="btn secondary" id="ytP" type="button" disabled style="flex:1">▶ Preview</button><button class="btn" id="ytA" type="button" disabled style="flex:1">Apply</button></div></div>');
 const au=new Audio(),V=$('ywV'),H=$('ywH'),C=$('ywC'),T=$('ytT'),P=$('ytP'),Ap=$('ytA');let dur=0,start=+s.start||0,len=LEN(s),pad=0,peaks=null,dt;const LB=[...m.querySelectorAll('#ytL [data-l]')];const mark=()=>LB.forEach(b=>b.classList.toggle('on',+b.dataset.l===len));mark();
 m.addEventListener('click',e=>{if(e.target===m||e.target.classList.contains('ys-x'))au.pause()});
 function ui(){const end=Math.min(dur,start+len);T.textContent='✂ '+fmt(start)+' → '+fmt(end)+' ('+len+' sec)  ·  scroll panni select pannunga'}
 function paint(){const x=C.getContext('2d'),col=(getComputedStyle(document.body).getPropertyValue('--teal')||'#0f766e').trim()||'#0f766e';x.clearRect(0,0,C.width,84);
  const len=dur*PXS,n=Math.floor(len/3);for(let i=0;i<n;i++){const v=peaks?peaks[Math.min(peaks.length-1,Math.floor(i/n*peaks.length))]:.15,h=Math.max(3,v*66);x.fillStyle=col;x.globalAlpha=peaks?.75:.35;x.fillRect(pad+i*3,(84-h)/2+6,2,h)}
  x.globalAlpha=1;x.fillStyle='#456';x.font='10px sans-serif';for(let t=0;t<=dur;t+=5){x.fillRect(pad+t*PXS,0,1,t%30===0?14:t%10===0?9:5);if(t%30===0)x.fillText(fmt(t),pad+t*PXS+3,12)}}
 au.preload='metadata';au.onloadedmetadata=async()=>{dur=isFinite(au.duration)?au.duration:CLIP;const W=V.clientWidth,hw=Math.min(len,dur)*PXS;pad=Math.max(0,(W-hw)/2);
  H.style.left=pad+'px';H.style.width=hw+'px';C.width=Math.ceil(pad*2+dur*PXS);start=Math.max(0,Math.min(start,Math.max(0,dur-len)));LB.forEach(b=>{if(+b.dataset.l>dur+.5)b.disabled=true});if(len>dur)len=Math.max(1,Math.floor(dur));mark();H.style.width=Math.min(len,dur)*PXS+'px';
  paint();requestAnimationFrame(()=>{V.scrollLeft=start*PXS});P.disabled=false;Ap.disabled=false;ui();
  if(s.local&&s.file){peaks=await peaksOf(s.file,Math.floor(dur*PXS/3));if(peaks)paint()}};
 au.onerror=()=>{T.textContent='Song load aagala'};au.src=s.audio_url;
 const stop=()=>{au.pause();P.textContent='▶ Preview'};
 au.ontimeupdate=()=>{if(au.currentTime>=start+len)stop()};au.onended=stop;
 P.onclick=()=>{if(!au.paused){stop();return}au.currentTime=start;au.play().catch(()=>{});P.textContent='⏸ Stop'};
 V.onscroll=()=>{if(!dur)return;start=Math.max(0,Math.min(Math.round(V.scrollLeft/PXS*2)/2,Math.max(0,dur-len)));ui();clearTimeout(dt);dt=setTimeout(()=>{if(!au.paused)au.currentTime=start},150)};
 LB.forEach(b=>b.onclick=()=>{if(!dur)return;len=+b.dataset.l;mark();H.style.width=Math.min(len,dur)*PXS+'px';start=Math.max(0,Math.min(start,Math.max(0,dur-len)));V.scrollLeft=start*PXS;ui();if(!au.paused){au.currentTime=start}});
 Ap.onclick=()=>{au.pause();commit(Object.assign({},s,{start,len:Math.max(1,Math.floor(Math.min(len,dur)))}),start)}}
function commit(s,start){picked=s;if(s.local){s.savedId=null;s.clipP=encodeClip(s.file,start,s.len)}window.__songId=s.local?null:s.id;window.__songStart=start;window.__songLen=LEN(s);A.pause();toneStop();renderSel();document.querySelector('.ys-ov')?.remove();const pg=$('ysLib');if(pg){pg.remove();document.body.style.overflow=''}}
async function library(body){body.innerHTML='<div id="ysLB"></div><div id="ysMine"></div>';libList($('ysLB'),'Select');mineList($('ysMine'))}
function libList(box,label){
 box.innerHTML='<input class="ys-search" placeholder="Song / movie / music director தேடுங்க"><div class="ys-chips" id="ysFk"><button type="button" data-f="all" class="on">All</button><button type="button" data-f="song">🎵 Songs</button><button type="button" data-f="tone">🎹 Ringtones</button></div><div class="ysl">Loading…</div>';
 const q=box.querySelector('input'),list=box.querySelector('.ysl');let t,fk='all';
 async function load(){const k=q.value.trim().replace(/[%_,()]/g,' ');
  let r=sb().from('yau_songs').select(COLS).eq('status','approved').order('created_at',{ascending:false}).limit(40);
  if(fk==='song')r=r.is('rttl',null);else if(fk==='tone')r=r.not('rttl','is',null);
  if(k)r=r.or('title.ilike.%'+k+'%,movie.ilike.%'+k+'%,music_director.ilike.%'+k+'%');
  const d=await r;if(d.error){list.textContent='Library load failed';return}
  const songs=await Promise.all((d.data||[]).map(signSong));
  list.innerHTML=songs.length?songs.map(s=>'<div class="ys-row"><button data-p aria-label="Play">▶</button><div class="t"><b>'+esc(s.title)+'</b><small>'+meta(s)+'<br>'+credit(s)+'</small></div><button class="go" data-s>'+(label==='Select'?'Select':'Post-la use')+'</button></div>').join(''):'<p class="ys-msg">Song innum illa. Mela upload pannunga.</p>';
  list.querySelectorAll('.ys-row').forEach((row,i)=>{const s=songs[i];row.querySelector('[data-p]').onclick=e=>{const b=e.target;if(s.rttl){TN.btn===b?toneStop():tonePlay(s.rttl,b)}else play(s.audio_url,b)};row.querySelector('[data-s]').onclick=()=>pick(s)})}
 q.oninput=()=>{clearTimeout(t);t=setTimeout(load,300)};box.querySelector('#ysFk').onclick=e=>{const b=e.target.closest('button[data-f]');if(!b)return;fk=b.dataset.f;box.querySelectorAll('#ysFk button').forEach(x=>x.classList.toggle('on',x===b));load()};load();box._reload=load}
async function mineList(box){
 const u=(await sb().auth.getUser()).data.user;
 const r=await sb().from('yau_songs').select(COLS).eq('uploader_id',u.id).in('status',['personal','pending','rejected','removed']).order('created_at',{ascending:false}).limit(10);
 box.innerHTML=r.data&&r.data.length?'<h3 style="margin:16px 0 0">என் uploads</h3>'+r.data.map(s=>'<div class="ys-row"><div class="t"><b>'+esc(s.title)+'</b><small>'+meta(s)+'</small>'+(s.reject_reason?'<small>Reason: '+esc(s.reject_reason)+'</small>':'')+'</div><span class="ys-pill '+s.status+'">'+({pending:'Admin review-la',rejected:'Reject',removed:'Removed'}[s.status]||s.status)+'</span></div>').join(''):''}

/* ---------- YAU MUSIC Library page: its own song-post tool ---------- */
function openLibrary(){$('ysLib')?.remove();
 const p=document.createElement('div');p.id='ysLib';p.className='ys-page';
 p.innerHTML='<div class="ys-ph"><button id="ysBack" aria-label="Back">←</button><b>🎵 YAU MUSIC Library</b></div><div class="ys-pb"><section class="card"><h2>🎶 Library</h2><div id="ysLB2"></div></section></div>';
 document.body.appendChild(p);document.body.style.overflow='hidden';
 $('ysBack').onclick=()=>{A.pause();toneStop();p.remove();document.body.style.overflow=''};
 libList($('ysLB2'),'Use');adminSongs(p.querySelector('.ys-pb'));adminTones(p.querySelector('.ys-pb'))}

/* ---------- ADMIN: Ringtone (RTTL) add / remove — users only pick & use ---------- */
async function adminTones(pb){let ok=false;try{const r=await sb().rpc('is_admin');ok=r.data===true}catch(_){}if(!ok)return;
 const sec=document.createElement('section');sec.className='card';
 sec.innerHTML='<h2>🎹 Admin · Ringtones</h2><div class="ys-f"><label>Tune பேர்<input type="text" id="atT" maxlength="60" placeholder="Tune name"></label><label>RTTL<textarea id="atR" rows="3" maxlength="600" spellcheck="false" placeholder="Name:d=4,o=5,b=120:c,d,e,4g" style="padding:10px;border:1.5px solid var(--line);border-radius:12px;font-size:16px;background:#f6faf9;width:100%;font-family:monospace"></textarea></label><div style="display:flex;gap:8px"><button class="btn" id="atP" type="button">▶ Test</button><button class="btn" id="atS" type="button">💾 Save</button></div></div><p class="ys-msg" id="atM"></p><p class="ys-msg"><a href="retro.html">🎹 Composer-la compose panni COPY pannunga, inga paste pannunga</a></p><div id="atL"></div>';
 pb.appendChild(sec);const $$=x=>sec.querySelector(x),M=$$('#atM'),say=(t,bad)=>{M.className='ys-msg'+(bad?' err':'');M.textContent=t||''};
 async function list(){const r=await sb().from('yau_songs').select('id,title,rttl').not('rttl','is',null).eq('status','approved').order('created_at',{ascending:false}).limit(50);
  $$('#atL').innerHTML=(r.data||[]).map(x=>'<div class="ys-row" data-id="'+esc(x.id)+'"><button data-p aria-label="Play">▶</button><div class="t"><b>'+esc(x.title)+'</b></div><button class="go" data-d>Remove</button></div>').join('')||'<p class="ys-msg">Ringtone innum illa.</p>';
  $$('#atL').querySelectorAll('.ys-row').forEach((row,i)=>{const x=r.data[i];row.querySelector('[data-p]').onclick=e=>{TN.btn===e.target?toneStop():tonePlay(x.rttl,e.target)};
   row.querySelector('[data-d]').onclick=async e=>{if(!confirm('Remove "'+x.title+'"?'))return;e.target.disabled=true;const q=await sb().rpc('admin_remove_ringtone',{p_id:x.id});if(q.error){e.target.disabled=false;return say(q.error.message,1)}say('Removed ✓');list();$('ysLB2')?._reload?.()}})}
 $$('#atP').onclick=e=>{const v=$$('#atR').value.trim();if(!rttlPlan(v))return say('RTTL thappa irukku (format: name:d=4,o=5,b=120:notes)',1);say('');TN.btn===e.target?toneStop():tonePlay(v,e.target)};
 $$('#atS').onclick=async e=>{const t=$$('#atT').value.trim(),v=$$('#atR').value.trim();if(!t)return say('Tune peyar podunga',1);if(!rttlPlan(v))return say('RTTL thappa irukku (format: name:d=4,o=5,b=120:notes)',1);
  e.target.disabled=true;const q=await sb().rpc('admin_add_ringtone',{p_title:t,p_rttl:v});e.target.disabled=false;if(q.error)return say(q.error.message,1);
  say('Saved ✓');$$('#atT').value='';$$('#atR').value='';list();$('ysLB2')?._reload?.()};
 list()}
/* ---------- ADMIN: user song check + title / movie / music director edit + approve / reject ---------- */
async function adminSongs(pb){let ok=false;try{const r=await sb().rpc('is_admin');ok=r.data===true}catch(_){}if(!ok)return;
 const sec=document.createElement('section');sec.className='card';sec.innerHTML='<h2>🛡️ Admin · Song review</h2><div class="ys-chips" id="asT"><button type="button" data-s="pending" class="on">Pending</button><button type="button" data-s="approved">Approved</button><button type="button" data-s="rejected">Rejected</button></div><div id="asL"></div>';
 pb.insertBefore(sec,pb.firstChild);let st='pending';const L=sec.querySelector('#asL');
 const inp=(k,v,ph,w)=>'<input data-k="'+k+'" value="'+esc(v)+'" placeholder="'+ph+'" maxlength="100" style="padding:9px;border:1.5px solid var(--line);border-radius:10px;font-size:16px;background:#f6faf9;'+(w?'width:'+w+';':'flex:1;min-width:0;')+'">';
 async function load(){L.innerHTML='<p class="ys-msg">Loading…</p>';
  const r=await sb().from('yau_songs').select(COLS).eq('status',st).order('created_at',{ascending:false}).limit(40);
  if(r.error){L.innerHTML='<p class="ys-msg err">'+esc(r.error.message)+'</p>';return}
  const songs=await Promise.all((r.data||[]).map(signSong));
  L.innerHTML=songs.length?songs.map(x=>'<div class="ys-row" data-id="'+esc(x.id)+'" style="flex-direction:column;align-items:stretch"><div style="display:flex;gap:8px;align-items:center"><button data-a="p" aria-label="Play">▶</button><small style="flex:1">'+credit(x)+' · '+esc(x.status)+'</small></div>'
   +'<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">'+inp('title',x.title,'Song title','100%')+inp('movie',x.movie,'Movie','100%')+inp('music_director',x.music_director,'Music director','100%')+inp('year',x.year||'','Year','100px')+'</div>'
   +'<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap"><button class="go" data-a="s">💾 Save</button>'+(st!=='approved'?'<button class="go" data-a="ok">✅ Approve</button>':'')+(st!=='rejected'?'<button class="no" data-a="no">❌ Reject</button>':'')+'</div><p class="ys-msg" data-m></p></div>').join(''):'<p class="ys-msg">Songs illa</p>';
  L._d={};songs.forEach(x=>L._d[x.id]=x)}
 sec.querySelector('#asT').onclick=e=>{const b=e.target.closest('[data-s]');if(!b)return;st=b.dataset.s;sec.querySelectorAll('#asT button').forEach(x=>x.classList.toggle('on',x===b));A.pause();load()};
 L.onclick=async e=>{const b=e.target.closest('[data-a]');if(!b)return;const row=b.closest('.ys-row'),id=row.dataset.id,x=L._d[id],m=row.querySelector('[data-m]'),k=b.dataset.a;
  if(k==='p'){play(x.audio_url,b);return}
  const v={};row.querySelectorAll('[data-k]').forEach(i=>v[i.dataset.k]=i.value.trim());
  const upd={title:v.title,movie:v.movie,music_director:v.music_director,year:v.year?(+v.year||null):null};
  if(!upd.title){m.className='ys-msg err';m.textContent='Title venum';return}
  if(k==='ok')upd.status='approved';
  if(k==='no'){const r=prompt('Reject reason (user-ku theriyum)');if(r===null)return;b.disabled=true;const q=await sb().rpc('admin_reject_song',{p_id:id,p_reason:r.slice(0,200)});b.disabled=false;if(q.error){m.className='ys-msg err';m.textContent=q.error.message+' (yau_songs_v6.sql run pannunga)';return}if(q.data)await sb().storage.from('songs').remove([q.data]);A.pause();load();return}
  b.disabled=true;const q=await sb().from('yau_songs').update(upd).eq('id',id).select('id');b.disabled=false;
  if(q.error||!q.data||!q.data.length){m.className='ys-msg err';m.textContent=q.error?q.error.message:'Save aagala (admin update permission illa: SQL policy run pannunga)';return}
  if(k==='s'){m.className='ys-msg';m.textContent='✓ Saved';Object.assign(x,upd)}else{A.pause();load()}};
 load()}

/* ---------- own song from phone folder: pick -> 20 sec cut (ticks come in Preview) ---------- */
const localSong=f=>({local:true,file:f,title:(f.name.replace(/\.[^.]+$/,'').replace(/_+/g,' ').trim()||'My song').slice(0,100),movie:'',music_director:'',year:null,audio_url:URL.createObjectURL(f),uploader_name:'You'});
function songOk(f){if(!/^audio\//.test(f.type)&&!/\.(mp3|m4a)$/i.test(f.name))return 'Audio file mattum';if(f.size>10*1024*1024)return 'File 10MB-ku keezha irukkanum';return ''}
function uploadForm(body){
 body.innerHTML='<div class="ys-f"><label>Song file (mp3 / m4a, 10MB வரை)<input type="file" id="ysFile" accept="audio/*,.mp3,.m4a"></label><button class="btn" id="ysGo" type="button" disabled>✂ Next: 20 sec cut</button><p class="ys-msg" id="ysMsg"></p><p class="ys-msg" style="color:var(--muted)">Song name / music director-a Admin paarthu update pannuvaanga. Tick Preview-la varum.</p></div>';
 const fi=$('ysFile'),go=$('ysGo'),msg=$('ysMsg');fi.onchange=()=>{go.disabled=!fi.files[0]};
 go.onclick=()=>{const f=fi.files[0],e=songOk(f);msg.className='ys-msg err';msg.textContent=e;if(!e)openTrim(localSong(f))}}

/* ---------- song chip on feed posts ---------- */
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

/* ---------- Create page: colour tool (photo + video) with song buttons ---------- */
const MAXV=20,ED={f:null,img:null,kind:'',v:{b:0,c:0,s:0,w:0},live:null,crop:{x:0,y:0,w:1,h:1},cropOn:false,lock:null,iw:0,ih:0},PRE={Original:[0,0,0,0],Auto:[4,10,18,6],Warm:[5,5,10,35],Cool:[0,5,0,-35],'B&W':[0,10,-100,0],Vivid:[5,15,40,0]};
function adjust(x,w,h,v){const d=x.getImageData(0,0,w,h),a=d.data,B=v.b*2.55,C=v.c*2.55,f=(259*(C+255))/(255*(259-C)),S=1+v.s/100,W=v.w*.6;
 for(let i=0;i<a.length;i+=4){let r=a[i],g=a[i+1],b=a[i+2];r=f*(r-128)+128+B;g=f*(g-128)+128+B;b=f*(b-128)+128+B;
  const y=.299*r+.587*g+.114*b;r=y+(r-y)*S;g=y+(g-y)*S;b=y+(b-y)*S;r+=W;b-=W;
  a[i]=r<0?0:r>255?255:r;a[i+1]=g<0?0:g>255?255:g;a[i+2]=b<0?0:b>255?255:b}
 x.putImageData(d,0,0)}
const dirtyV=v=>!!(v.b||v.c||v.s||v.w),isCrop=c=>!!c&&(c.x>.001||c.y>.001||c.w<.999||c.h<.999),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const edDirty=()=>!!(ED.f&&ED.f===YAU.create.file&&(ED.img||ED.kind==='vid')&&(dirtyV(ED.v)||isCrop(ED.crop)));
const dims=()=>ED.kind==='img'&&ED.img?[ED.img.width,ED.img.height]:[ED.iw||0,ED.ih||0];
/* image with crop + colour applied (editor shows full frame, preview/bake use this) */
function renderImg(max){const c=ED.crop||{x:0,y:0,w:1,h:1},W=ED.img.width,H=ED.img.height,sx=W*c.x,sy=H*c.y,sw=W*c.w,sh=H*c.h,sc=Math.min(1,max/Math.max(sw,sh)),cv=document.createElement('canvas');
 cv.width=Math.max(2,Math.round(sw*sc));cv.height=Math.max(2,Math.round(sh*sc));const x=cv.getContext('2d');x.drawImage(ED.img,sx,sy,sw,sh,0,0,cv.width,cv.height);if(dirtyV(ED.v))adjust(x,cv.width,cv.height,ED.v);return cv}
function labels(){'bcsw'.split('').forEach(k=>{const e=$('ysv_'+k);if(e)e.textContent=ED.v[k]})}
let raf;function draw(){labels();if(ED.kind!=='img')return;cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const cv=$('ysCv');if(!cv||!ED.img)return;const sc=Math.min(1,540/ED.img.width);cv.width=Math.round(ED.img.width*sc);cv.height=Math.round(ED.img.height*sc);
 const x=cv.getContext('2d');x.drawImage(ED.img,0,0,cv.width,cv.height);if(dirtyV(ED.v))adjust(x,cv.width,cv.height,ED.v);fitCv()})}
/* live graded video preview on a canvas (same adjust() as the final bake) */
function mkLive(f,getCv,max,useCrop){const v=document.createElement('video'),url=URL.createObjectURL(f);v.muted=true;v.loop=true;v.playsInline=true;v.setAttribute('playsinline','');let on=true,r=0;
 const L={v,stop(){on=false;cancelAnimationFrame(r);v.pause();v.removeAttribute('src');try{v.load()}catch(_){}URL.revokeObjectURL(url)}};
 const tick=()=>{if(!on)return;const cv=getCv();if(!cv){L.stop();return}
  if(v.videoWidth){ED.iw=v.videoWidth;ED.ih=v.videoHeight;const c=useCrop?ED.crop:null,sx=c?v.videoWidth*c.x:0,sy=c?v.videoHeight*c.y:0,sw=c?v.videoWidth*c.w:v.videoWidth,sh=c?v.videoHeight*c.h:v.videoHeight,
   sc=Math.min(1,max/sw),w=Math.max(2,Math.round(sw*sc)),h=Math.max(2,Math.round(sh*sc));
   if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;cv.dispatchEvent(new Event('ysresize'))}
   const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(v,sx,sy,sw,sh,0,0,w,h);if(dirtyV(ED.v))adjust(x,w,h,ED.v)}
  r=requestAnimationFrame(tick)};
 v.src=url;v.play().catch(()=>{});tick();return L}
function pageEl(id,title,html,onBack){document.getElementById(id)?.remove();const p=document.createElement('div');p.id=id;p.className='ys-page';
 p.innerHTML='<div class="ys-ph"><button type="button" class="pgb" aria-label="Back">←</button><b>'+title+'</b></div><div class="ys-pb">'+html+'</div>';document.body.appendChild(p);
 p.querySelector('.pgb').onclick=()=>{A.pause();if(onBack)onBack();p.remove()};return p}
function startEdLive(){if(ED.live){ED.live.stop();ED.live=null}
 const cv=$('ysCv');if(ED.kind==='vid'&&cv){if(!cv._ro){cv._ro=1;cv.addEventListener('ysresize',fitCv)}ED.live=mkLive(ED.f,()=>$('ysCv'),360);cv.onclick=null}}
function fitCv(){const cv=$('ysCv'),p=$('ysCp');if(!cv||!p||!cv.width)return;const aw=p.clientWidth||300,ah=Math.round(innerHeight*.5),sc=Math.min(aw/cv.width,ah/cv.height);cv.style.width=Math.round(cv.width*sc)+'px';cv.style.height=Math.round(cv.height*sc)+'px';paintCrop()}
function paintCrop(){const e=$('ysCr');if(!e)return;const c=ED.crop;e.style.display=ED.cropOn?'block':'none';e.style.left=c.x*100+'%';e.style.top=c.y*100+'%';e.style.width=c.w*100+'%';e.style.height=c.h*100+'%'}
function setCropMode(k){const [iw,ih]=dims();if(k!=='full'&&!iw)return;
 if(k==='full'){ED.cropOn=false;ED.lock=null;ED.crop={x:0,y:0,w:1,h:1}}
 else if(k==='free'){ED.cropOn=true;ED.lock=null;if(!isCrop(ED.crop))ED.crop={x:.1,y:.1,w:.8,h:.8}}
 else{const r=k==='9:16'?9/16:16/9;ED.cropOn=true;ED.lock=r;let w,h;if(iw/ih>r){h=1;w=r*ih/iw}else{w=1;h=iw/(r*ih)}ED.crop={x:(1-w)/2,y:(1-h)/2,w,h}}
 paintCrop()}
function bindCrop(){const el=$('ysCr'),w=$('ysCw');if(!el||!w)return;let st=null;
 el.addEventListener('pointerdown',e=>{if(!ED.cropOn)return;e.preventDefault();const r=w.getBoundingClientRect();st={h:e.target.dataset.h||'mv',x:e.clientX,y:e.clientY,W:r.width,H:r.height,c:Object.assign({},ED.crop)};try{el.setPointerCapture(e.pointerId)}catch(_){}});
 el.addEventListener('pointermove',e=>{if(!st)return;e.preventDefault();const dx=(e.clientX-st.x)/st.W,dy=(e.clientY-st.y)/st.H;let c=Object.assign({},st.c);
  if(st.h==='mv'){c.x=clamp(c.x+dx,0,1-c.w);c.y=clamp(c.y+dy,0,1-c.h)}
  else{let x1=c.x,y1=c.y,x2=c.x+c.w,y2=c.y+c.h;const L=st.h[1]==='l',T=st.h[0]==='t';
   if(L)x1=clamp(x1+dx,0,x2-.08);else x2=clamp(x2+dx,x1+.08,1);
   if(T)y1=clamp(y1+dy,0,y2-.08);else y2=clamp(y2+dy,y1+.08,1);
   if(ED.lock){const [iw,ih]=dims();let nw=x2-x1,nh=nw*iw/(ED.lock*ih);if(T)y1=y2-nh;else y2=y1+nh;
    if(y1<0){y1=0;nh=y2-y1;nw=nh*ED.lock*ih/iw;if(L)x1=x2-nw;else x2=x1+nw}
    if(y2>1){y2=1;nh=y2-y1;nw=nh*ED.lock*ih/iw;if(L)x1=x2-nw;else x2=x1+nw}}
   c={x:x1,y:y1,w:x2-x1,h:y2-y1}}
  if(c.x<-.001||c.y<-.001||c.x+c.w>1.001||c.y+c.h>1.001||c.w<.07||c.h<.07)return;ED.crop=c;paintCrop()});
 const end=()=>{st=null};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)}
/* IMAGE button on Create page -> phone picker -> Edit page */
function interceptImage(){document.addEventListener('click',e=>{const b=e.target.closest('.crf [data-m="img"],.crf [data-m="vid"]');if(!b)return;e.stopImmediatePropagation();e.preventDefault();
 const i=document.createElement('input');i.type='file';i.accept=b.dataset.m==='vid'?'video/*':'image/*';i.onchange=()=>{const f=i.files[0];if(!f)return;YAU.create.attach(f,'rmImgPv');openEditor()};i.click()},true)}
function openEditor(){const C=YAU.create,f=C.file;if(!f)return;
 ED.f=f;ED.v={b:0,c:0,s:0,w:0};ED.img=null;ED.crop={x:0,y:0,w:1,h:1};ED.cropOn=false;ED.lock=null;ED.iw=0;ED.ih=0;
 ED.kind=/^video\//.test(f.type)?'vid':(/^image\//.test(f.type)&&!/gif/.test(f.type))?'img':'';
 const media=ED.kind?'<div id="ysCp" style="width:100%"><div class="ys-cw" id="ysCw"><canvas id="ysCv"></canvas><div class="ys-cr" id="ysCr"><i data-h="tl" style="left:0;top:0"></i><i data-h="tr" style="left:100%;top:0"></i><i data-h="bl" style="left:0;top:100%"></i><i data-h="br" style="left:100%;top:100%"></i></div></div></div>':'<img alt="" src="'+URL.createObjectURL(f)+'" style="width:100%;max-height:56dvh;object-fit:contain;border-radius:14px;background:#000">';
 const crop=ED.kind?'<div><b style="color:var(--ink)">✂ Crop</b><div class="ys-chips" id="ysCrop">'+[['full','Full'],['9:16','9:16'],['16:9','16:9'],['free','Manual']].map(a=>'<button type="button" data-crop="'+a[0]+'"'+(a[0]==='full'?' class="on"':'')+'>'+a[1]+'</button>').join('')+'</div></div>':'';
 const chips=ED.kind?'<div><b style="color:var(--ink)">🎨 Color</b><div class="ys-chips">'+Object.keys(PRE).map(k=>'<button type="button" data-pre="'+esc(k)+'"'+(k==='Original'?' class="on"':'')+'>'+esc(k)+'</button>').join('')+'</div></div>':'';
 const p=pageEl('ysEP',ED.kind==='vid'?'🎬 Video edit':ED.kind==='img'?'🖼️ Photo edit':'🎨 Edit',media+crop+chips+'<button class="btn secondary" id="epSong" type="button">🎵 Add song (en phone song)</button><div id="ysSel3"></div><h3 style="margin:14px 0 0">🎁 YAU MUSIC · Donated songs</h3><div id="epLB"></div><button class="btn" id="epPrev" type="button" style="position:sticky;bottom:10px;z-index:3">Preview ▶</button>',()=>{if(ED.live){ED.live.stop();ED.live=null}});
 p.querySelectorAll('[data-pre]').forEach(b=>b.onclick=()=>{const q=PRE[b.dataset.pre];'bcsw'.split('').forEach((k,j)=>ED.v[k]=q[j]);p.querySelectorAll('[data-pre]').forEach(x=>x.classList.toggle('on',x===b));draw()});
 p.querySelectorAll('[data-crop]').forEach(b=>b.onclick=()=>{setCropMode(b.dataset.crop);p.querySelectorAll('[data-crop]').forEach(x=>x.classList.toggle('on',x===b))});
 bindCrop();
 if(ED.kind==='img'){const img=new Image();img.onload=()=>{ED.img=img;draw()};img.src=URL.createObjectURL(f)}else{startEdLive();const t=document.createElement('video'),tu=URL.createObjectURL(f);t.preload='metadata';t.onloadedmetadata=()=>{URL.revokeObjectURL(tu);if(isFinite(t.duration)&&t.duration>MAXV+.5){const cr=$('ysCrop'),pr=p.querySelector('[data-pre]');cr&&(cr.parentElement.style.display='none');pr&&(pr.parentElement.parentElement.style.display='none');ED.v={b:0,c:0,s:0,w:0};ED.crop={x:0,y:0,w:1,h:1};ED.cropOn=false;const n=document.createElement('p');n.className='ys-msg';n.textContent='Video '+MAXV+' sec-ku mela irukku. Crop / Color apply aagaadhu. Song mattum serkkalaam.';p.querySelector('.ys-pb').insertBefore(n,$('epSong'))}};t.src=tu}
 $('epSong').onclick=pickSongFile;$('epPrev').onclick=()=>{if(ORIG)openPreview(ORIG)};libList($('epLB'),'Select');renderSel()}
/* Add song -> phone folder -> details -> 20 sec cut */
function pickSongFile(){const i=document.createElement('input');i.type='file';i.accept='audio/*,.mp3,.m4a';i.onchange=()=>{const f=i.files[0];if(f)askMeta(f)};i.click()}
function askMeta(f){const e=songOk(f);if(e){alert(e);return}openTrim(localSong(f))}
/* bake = colour grade + compress in ONE pass. "-yg" in the name tells yauSqueeze not to compress it again */
const NAMEG=/-yg\.\w+$/;
async function bake(msg){if(ED.kind==='vid')return bakeVid(msg);
 const cv=renderImg(1080);let blob=await new Promise(r=>cv.toBlob(r,'image/webp',.78)),ext='webp';if(!blob||blob.type!=='image/webp'){blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.8));ext='jpg'}
 return new File([blob],(ED.f.name.replace(/\.[^.]+$/,'')||'photo')+'-yg.'+ext,{type:blob.type})}
async function bakeVid(msg){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('Indha browser-la video colour apply aagadhu. Chrome use pannunga.');
 const f=ED.f,v=document.createElement('video'),url=URL.createObjectURL(f);v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.src=url;
 await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=()=>no(Error('Video padikka mudiyala'))});
 if(!isFinite(v.duration)||v.duration>MAXV+.5){URL.revokeObjectURL(url);throw Error('🎞️ Video 20 sec-ku mela vendam')}
 const c=ED.crop,sx=v.videoWidth*c.x,sy=v.videoHeight*c.y,sw=v.videoWidth*c.w,sh=v.videoHeight*c.h,sc=Math.min(1,480/Math.min(sw,sh)),w=Math.max(2,Math.round(sw*sc/2)*2),h=Math.max(2,Math.round(sh*sc/2)*2),cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const x=cv.getContext('2d',{willReadFrequently:true}),tracks=[...cv.captureStream(30).getVideoTracks()];let ac=null;
 /* song attached -> video audio is not stored (feed plays the song, video stays muted) = smaller file */
 if(picked)v.muted=true;else{try{const AC=window.AudioContext||window.webkitAudioContext;ac=new AC();const src=ac.createMediaElementSource(v),ds=ac.createMediaStreamDestination();src.connect(ds);tracks.push(...ds.stream.getAudioTracks());if(ac.state==='suspended')await ac.resume()}catch(_){ac=null}}
 const mt=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mt)throw Error('Indha browser-la video colour apply aagadhu.');
 const rec=new MediaRecorder(new MediaStream(tracks),{mimeType:mt,videoBitsPerSecond:600000,audioBitsPerSecond:48000}),ch=[];rec.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};
 const done=new Promise(r=>rec.onstop=r);let on=true;
 const loop=()=>{if(!on)return;x.drawImage(v,sx,sy,sw,sh,0,0,w,h);if(dirtyV(ED.v))adjust(x,w,h,ED.v);if(msg)msg.textContent='🎞️ Colour apply aagudhu '+Math.min(99,Math.round(v.currentTime/v.duration*100))+'%';requestAnimationFrame(loop)};
 const stop=()=>{if(!on)return;on=false;try{if(rec.state!=='inactive')rec.stop()}catch(_){}};
 v.onended=stop;setTimeout(stop,(v.duration+4)*1000);
 rec.start(1000);try{await v.play()}catch(_){v.muted=true;await v.play()}loop();await done;
 v.pause();URL.revokeObjectURL(url);if(ac)try{ac.close()}catch(_){}
 const blob=new Blob(ch,{type:mt.split(';')[0]});if(!blob.size)throw Error('Video colour apply aagala');
 return new File([blob],(f.name.replace(/\.[^.]+$/,'')||'video')+'-yg.'+(/mp4/.test(mt)?'mp4':'webm'),{type:blob.type})}
/* already graded+compressed files skip the second squeeze (no double quality loss, no double wait) */
const _sq=window.yauSqueeze;window.yauSqueeze=function(f,m,q){return f&&NAMEG.test(f.name||'')?f:(_sq?_sq.apply(this,arguments):f)};
/* 20 sec clip -> AAC (mp4) or Opus (webm) ~48 kbps = ~120 KB. Real-time record of a silent stream, runs in background after Apply. WAV fallback. */
async function encodeClip(file,start,len){
 try{if(!window.MediaRecorder)throw 0;
  const AC=window.AudioContext||window.webkitAudioContext,ac=new AC();let buf;
  try{buf=await ac.decodeAudioData(await file.arrayBuffer())}catch(e){try{ac.close()}catch(_){}throw e}
  const mt=['audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/webm;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mt){try{ac.close()}catch(_){}throw 0}
  const dur=Math.min(len||CLIP,Math.max(1,buf.duration-start));if(ac.state==='suspended')await ac.resume();
  const src=ac.createBufferSource(),g=ac.createGain(),ds=ac.createMediaStreamDestination();src.buffer=buf;src.connect(g);g.connect(ds);
  const t0=ac.currentTime;g.gain.setValueAtTime(1,t0);g.gain.setValueAtTime(1,t0+Math.max(0,dur-.6));g.gain.linearRampToValueAtTime(0,t0+dur);
  const rec=new MediaRecorder(ds.stream,{mimeType:mt,audioBitsPerSecond:48000}),ch=[];rec.ondataavailable=e=>{if(e.data.size)ch.push(e.data)};
  const done=new Promise(r=>rec.onstop=r);rec.start(500);src.start(0,start,dur);
  let ended=false;const fin=()=>{if(ended)return;ended=true;try{if(rec.state!=='inactive')rec.stop()}catch(_){}};src.onended=fin;setTimeout(fin,(dur+3)*1000);
  await done;try{ac.close()}catch(_){}
  const blob=new Blob(ch,{type:mt.split(';')[0]});if(!blob.size)throw 0;
  return{blob,ext:/mp4/.test(mt)?'m4a':'webm',type:blob.type}
 }catch(_){try{return{blob:await clipWav(file,start,len),ext:'wav',type:'audio/wav'}}catch(e){return null}}}
/* (fallback) 20 sec mono WAV: keep only the 20 sec cut as a small mono WAV (about 0.9 MB instead of up to 10 MB) */
async function clipWav(file,start,len){
 const AC=window.AudioContext||window.webkitAudioContext,ac=new AC();let buf;
 try{buf=await ac.decodeAudioData(await file.arrayBuffer())}finally{try{ac.close()}catch(_){}}
 const SR=22050,dur=Math.min(len||CLIP,Math.max(1,buf.duration-start)),OC=window.OfflineAudioContext||window.webkitOfflineAudioContext,oc=new OC(1,Math.ceil(dur*SR),SR),src=oc.createBufferSource();
 src.buffer=buf;src.connect(oc.destination);src.start(0,start,dur);const out=(await oc.startRendering()).getChannelData(0);
 const n=out.length,ab=new ArrayBuffer(44+n*2),dv=new DataView(ab),W=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i))};
 W(0,'RIFF');dv.setUint32(4,36+n*2,true);W(8,'WAVE');W(12,'fmt ');dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,SR,true);dv.setUint32(28,SR*2,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);W(36,'data');dv.setUint32(40,n*2,true);
 const fade=Math.min(n,SR);for(let i=0;i<n;i++){let t=out[i];if(i>n-fade)t*=(n-i)/fade;t=Math.max(-1,Math.min(1,t));dv.setInt16(44+i*2,t<0?t*32768:t*32767,true)}
 return new Blob([ab],{type:'audio/wav'})}

async function saveLocal(s,donate,msg){if(s.savedId)return s.savedId;
 const u=(await sb().auth.getUser()).data.user,esq=x=>x.replace(/[%_\\]/g,'\\$&');
 if(donate){const d=await sb().from('yau_songs').select('id').ilike('title',esq(s.title)).ilike('movie',esq(s.movie)).eq('status','approved').limit(1);if(d.data&&d.data[0])throw Error('Indha song already YAU MUSIC library-la irukku. Library-la irundhu select pannunga.')}
 msg.textContent='Song 20 sec compress aagudhu…';
 const c=await (s.clipP||encodeClip(s.file,s.start||0,s.len));if(!c||!c.blob.size)throw Error('Song compress aagala. Vera song try pannunga.');
 const f=c.blob,ext=c.ext,ctype=c.type;
 msg.textContent='Song upload aagudhu…';const path=u.id+'/'+Date.now()+'.'+ext;
 const up=await sb().storage.from('songs').upload(path,f,{upsert:false,contentType:ctype,cacheControl:'31536000'});if(up.error)throw up.error;
 const url=sb().storage.from('songs').getPublicUrl(path).data.publicUrl;
 const ins=await sb().from('yau_songs').insert({title:s.title,movie:s.movie,music_director:s.music_director,year:s.year,audio_url:url,audio_path:path,uploader_id:u.id,status:donate?'pending':'personal',original_confirmed:true}).select('id').single();
 if(ins.error){await sb().storage.from('songs').remove([path]);throw ins.error}
 s.savedId=ins.data.id;s.start=0;return s.savedId}

function openPreview(orig){const C=YAU.create,s=picked,has=!!s,loc=has&&!!s.local,f=C.file;let media='',isVid=false,pv=null;
 if(ED.live){ED.live.stop();ED.live=null}
 if(f&&/^image\//.test(f.type)){media='<img alt="" id="ypImg" style="width:100%;max-height:50dvh;object-fit:contain;border-radius:12px;background:#000" src="'+(ED.kind==='img'&&ED.img&&ED.f===f?renderImg(1000).toDataURL('image/jpeg',.8):URL.createObjectURL(f))+'">'}
 else if(f&&/^video\//.test(f.type)){isVid=true;media='<canvas id="ypCv" style="width:100%;max-height:50dvh;object-fit:contain;border-radius:12px;background:#000"></canvas>'}
 const chip=has?'<div class="ys-sel" style="margin:0"><button type="button" id="ypPlay" aria-label="Play">▶</button><div class="t"><b>🎵 '+esc(s.title)+'</b><small>'+meta(s)+(meta(s)?'<br>':'')+credit(s)+(s.rttl?'':'<br>✂ '+fmt(s.start||0)+' → '+fmt((s.start||0)+LEN(s)))+'</small></div></div>':'';
 const ticks=loc?'<label class="ys-tick"><input type="checkbox" id="ypOk"><span>இந்தப் பாடலை என்னுடைய சொந்த விருப்பத்தின் பேரில் மட்டுமே பதிவேற்றுகிறேன். இதில் ஏதேனும் சிக்கல் வந்தால், அந்தப் பாடலை நீக்க அனுமதிக்கிறேன்.</span></label>'
  +'<label class="ys-tick" style="border-color:var(--line);background:#f6faf9"><input type="checkbox" id="ypDon"><span>Donate செய்யப்பட்ட பாடலை YAU users பயன்படுத்திக் கொள்ள சம்மதிக்கிறேன்.</span></label>':'';
 const aud='<label class="ys-f"><span style="font-weight:600;font-size:.88rem">📤 Send to</span><select id="ypAud">'+C.AUD.map(a=>'<option value="'+esc(a[0])+'"'+(a[0]===C.vis?' selected':'')+'>'+a[1]+' '+esc(a[2])+'</option>').join('')+'</select></label>';
 const m=pageEl('ysPP','👀 Preview',media+chip+'<label class="ys-f"><textarea id="ypCap" rows="2" maxlength="3000" placeholder="Post vakkiyam" style="padding:10px;border:1.5px solid var(--line);border-radius:12px;font-size:16px;background:#f6faf9;width:100%;resize:none">'+esc($('crTxt').value)+'</textarea></label>'+ticks+aud
  +'<button class="btn" id="ypGo" type="button"'+(loc?' disabled':'')+'>Send ▶</button><p class="ys-msg" id="ypM"></p>',()=>{if(pv)pv.stop();if($('ysEP'))setTimeout(()=>{if(ED.kind==='img')draw();else startEdLive()},50)});
 const ok=$('ypOk'),don=$('ypDon'),go=$('ypGo'),msg=$('ypM'),sel=$('ypAud');
 sel.onchange=()=>{C.vis=sel.value;try{localStorage.setItem('yau_vis',C.vis)}catch(_){}try{C.audLabel()}catch(_){}};
 if(isVid)pv=mkLive(f,()=>$('ypCv'),360,true);
 const mdEl=m.querySelector('#ypImg,#ypCv');if(mdEl&&has){mdEl.style.cursor='pointer';mdEl.onclick=()=>$('ypPlay').click()}
 if(ok)ok.onchange=()=>{go.disabled=!ok.checked};
 if(has)$('ypPlay').onclick=e=>{if(s.rttl){TN.btn===e.target?toneStop():tonePlay(s.rttl,e.target)}else playClip(s.audio_url,e.target,s.start,s.len)};
 const watch=()=>{const st=$('status'),ob=new MutationObserver(()=>{const t=st.textContent;
  if(t==='Posted!'){ob.disconnect();if(pv)pv.stop();if(ED.live){ED.live.stop();ED.live=null}A.pause();$('ysPP')?.remove();$('ysEP')?.remove()}
  else if(t&&t!=='Posting…'){ob.disconnect();msg.className='ys-msg err';msg.textContent=t;go.disabled=false}});ob.observe(st,{childList:true,characterData:true,subtree:true})};
 go.onclick=async()=>{if(loc&&!ok.checked)return;
  if(!f&&!$('ypCap').value.trim()){msg.className='ys-msg err';msg.textContent='Text illa na media serkkanum';return}
  go.disabled=true;msg.className='ys-msg';msg.textContent='Sending…';
  try{A.pause();window.__songId=has?(loc?await saveLocal(s,don.checked,msg):s.id):null;window.__songStart=has?(s.start||0):0;window.__songLen=has?LEN(s):CLIP;
   if(edDirty())C.file=await bake(msg);$('crTxt').value=$('ypCap').value;msg.textContent='Posting…';watch();orig()}
  catch(e){msg.className='ys-msg err';msg.textContent=e.message||'Send aagala';go.disabled=false}}}
function hookCreate(){const C=YAU.create,orig=C.post.bind(C);ORIG=orig;
 $('crGo').onclick=async()=>{const t=$('crTxt').value.trim();
  if(!picked||(!t&&!C.file)){try{if(!picked&&edDirty())C.file=await bake($('crSt'))}catch(e){$('crSt').textContent=e.message;return}return orig()}
  openPreview(orig)}}
/* audience: add "Followers" (viewers who follow the poster) next to Public / Friends / Only me */
function addFollowers(){const C=YAU.create;if(!C.AUD.some(a=>a[0]==='followers')){const i=Math.max(1,C.AUD.findIndex(a=>a[0]==='fav'));C.AUD.splice(i,0,['followers','➕','Followers','உங்களை follow பண்றவங்க மட்டும்'])}
 const L=$('rmAudL');if(L&&!L.querySelector('[value="followers"]')){const a=C.AUD.find(x=>x[0]==='followers'),lb=document.createElement('label');lb.className='rv';lb.innerHTML='<input type="radio" name="aud" value="followers"><span><b>'+a[1]+' '+a[2]+'</b><br><small>'+a[3]+'</small></span>';const ref=L.querySelector('[value="fav"]');ref?ref.closest('label').before(lb):L.appendChild(lb)}}

window.yauOpenLibrary=openLibrary;
/* Create page: show the chosen song under the text box too */
const cw=setInterval(()=>{const crb=document.querySelector('#crPage .crb');if(!crb||!window.YAU||!YAU.create||!$('crGo'))return;clearInterval(cw);
 const ed=document.createElement('div');ed.id='ysEd';crb.appendChild(ed);const d=document.createElement('div');d.id='ysSel2';crb.appendChild(d);renderSel();hookCreate();addFollowers();
 interceptImage()},700);
/* ---------- boot ---------- */
const boot=setInterval(async()=>{const pf=$('postFile');if(!pf||!sb()||$('app')?.classList.contains('hidden'))return;clearInterval(boot);
 const lab=pf.closest('label')||pf,btn=document.createElement('button');btn.type='button';btn.id='ysAdd';btn.className='btn secondary';btn.style.cssText='margin:8px 0 0';btn.textContent='🎵 Add song';btn.onclick=openPicker;
 const sel=document.createElement('div');sel.id='ysSel';lab.after(btn,sel);
 $('createPost').addEventListener('click',e=>{if(picked&&picked.local&&!window.__songId){e.stopImmediatePropagation();e.preventDefault();$('status').textContent='Own song-oda post panna Create page-la Preview / Send use pannunga'}},true);
 new MutationObserver(()=>{clearTimeout(ft);ft=setTimeout(decorate,150)}).observe($('feed'),{childList:true,subtree:true});decorate();
},500);
})();
