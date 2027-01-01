/* Festival surprise: plays when a greeting appears on screen (chat, reply, comment, post, story text). Once per festival per day. */
(function(){
const F=[["Tamil புத்தாண்டு","tamil new year|puthandu|தமிழ் புத்தாண்டு|சித்திரை","🌼🥭🪔"],["New Year","new year|புத்தாண்டு","🎉🎊✨"],["Pongal","pongal|பொங்கல்","🌾🍯☀️🐄"],["Republic Day","republic day|குடியரசு தின","🇮🇳🕊️"],["Independence Day","independence day|சுதந்திர தின","🇮🇳🕊️"],["Ramzan","ramzan|ramadan|eid|ரமலான்|ரம்ஜான்","🌙⭐🕌"],["Vinayagar Chaturthi","vinayagar chaturthi|விநாயகர் சதுர்த்தி","🐘🌺🥟"],["Ayudha Pooja","ayudha po+ja|ஆயுத பூஜை","🛠️🌼📚"],["Deepavali","deepavali|diwali|தீபாவளி","🪔🎆🍬"],["Christmas","christmas|xmas|கிறிஸ்துமஸ்","🎄🎅❄️⭐"],["Birthday","birthday|பிறந்த ?நாள்","🎂🎈🎁"]]
.map(([name,w,em])=>[name,new RegExp('(happy|இனிய)\\s+('+w+')(?![a-z])|('+w+')\\s*(wishes|vazh?th?[a-z]*|(நல்)?\\s*வாழ்த்து)','i'),em]);
const svg=b=>{const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400">'+b+'</svg>');return i};
const flame=(x,y)=>'<path d="M'+x+' '+y+'q-9 12 0 20q9-8 0-20" fill="#ffb300"/>';
const ART={Pongal:svg('<path d="M24 46h52q8 40-26 44q-34-4-26-44" fill="#b5522b"/><path d="M22 46q4-14 14-8q6-14 16-3q12-10 16 4q10-3 10 7z" fill="#fff8e1"/><path d="M28 64h44" stroke="#ffd54f" stroke-width="5"/><path d="M22 46q-12-16-6-34q10 14 10 32M78 46q12-16 6-34q-10 14-10 32" fill="#43a047"/>'),
Deepavali:svg(flame(50,30)+'<path d="M15 58h70q-8 28-35 28t-35-28" fill="#c1622d"/><path d="M25 68h50" stroke="#ffd54f" stroke-width="3"/>'),
Christmas:svg('<path d="M50 12l22 28H60l20 26H64l22 22H14l22-22H20l20-26H28z" fill="#2e9e4f"/><path d="M44 88h12v10H44z" fill="#8d5524"/><circle cx="50" cy="10" r="6" fill="#ffd54f"/><circle cx="42" cy="50" r="4" fill="#e53935"/><circle cx="60" cy="74" r="4" fill="#42a5f5"/>')};
const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147482000';
const x=c.getContext('2d');let p=[],run=0;
let n=0,title='';
function effect(em,name){c.width=innerWidth;c.height=innerHeight;const e=Array.from(new Intl.Segmenter().segment(em),s=>s.segment);p=[];n=0;title=name;
for(let b=0;b<7;b++)p.push({r:1,x:c.width*(.15+Math.random()*.7),y:c.height,ty:c.height*(.15+Math.random()*.35),t:-60-b*55,h:[45,330,190,110,20,275,55][b]});
for(let i=0;i<22;i++)p.push({x:Math.random()*c.width,y:-30,vx:0,vy:.7+Math.random(),t:-200-Math.random()*250,e:e[i%e.length],max:700});
if(!run){run=1;tick()}}
function tick(){n++;const W=c.width,H=c.height;
/* night sky fades in, then out; older sparks fade to leave trails */
x.globalCompositeOperation='source-over';x.clearRect(0,0,W,H);const dim=Math.max(0,Math.min(1,n/60,(760-n)/90))*.85;x.globalAlpha=dim;x.fillStyle='#020617';x.fillRect(0,0,W,H);
x.globalCompositeOperation='lighter';
p=p.filter(q=>q.t<(q.max||150));const add=[];
for(const q of p){if(++q.t<0)continue;
if(q.e){q.y+=q.vy;x.globalAlpha=Math.min(1,q.t/40,(q.max-q.t)/80);x.font='30px sans-serif';x.fillStyle='#fff';x.fillText(q.e,q.x+Math.sin(q.t/35)*18,q.y);continue}
if(q.r){q.y-=Math.max(2.5,(q.y-q.ty)/28);x.globalAlpha=1;const g=x.createLinearGradient(0,q.y,0,q.y+45);g.addColorStop(0,'#fff3c4');g.addColorStop(1,'transparent');x.fillStyle=g;x.fillRect(q.x-2,q.y,4,45);
if(q.y<=q.ty){q.t=999;q.max=1;for(let i=0;i<90;i++){const a=Math.random()*6.283,v=Math.sqrt(Math.random())*3.6;add.push({x:q.x,y:q.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:0,h:q.h+Math.random()*30})}}continue}
const ox=q.x,oy=q.y;q.vx*=.975;q.vy=q.vy*.975+.028;q.x+=q.vx;q.y+=q.vy;const f=Math.max(0,1-q.t/150);
x.globalAlpha=f*(q.t>90&&Math.random()<.35?.2:1);x.strokeStyle=`hsl(${q.h},100%,${55+f*35}%)`;x.lineWidth=2.5;x.beginPath();x.moveTo(ox-q.vx*5,oy-q.vy*5);x.lineTo(q.x,q.y);x.stroke()}
p=p.filter(q=>!(q.r&&q.max===1)).concat(add);
x.globalCompositeOperation='source-over';const art=ART[title];if(art&&art.complete){x.globalAlpha=Math.max(0,Math.min(1,(n-120)/100,(700-n)/90));const z=Math.min(W,H)*.45;x.drawImage(art,(W-z)/2,H*.6,z,z)}x.globalAlpha=Math.max(0,Math.min(1,(n-200)/80,(700-n)/90));x.textAlign='center';x.fillStyle='#ffe39a';x.shadowColor='#f4a825';x.shadowBlur=20;x.font=`bold ${Math.min(34,W/12)}px sans-serif`;x.fillText('Happy '+title+(title==='New Year'?' 2027':'')+' ✨',W/2,H*.55,W-24);x.shadowBlur=0;x.textAlign='left';
if(p.length&&n<760)requestAnimationFrame(tick);else{x.clearRect(0,0,W,H);run=0;p=[];c.remove()}}
const off=()=>{try{return localStorage.getItem('yfx:off')==='1'}catch(e){return false}};
function play(f){if(off()||run||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;document.body.appendChild(c);effect(f[2],f[0]);return true}
const key=f=>'yfx:'+f[0]+':'+new Date().toDateString();
const done=f=>{try{return localStorage.getItem(key(f))}catch(e){return null}};
const seen=new IntersectionObserver(list=>list.forEach(i=>{if(!i.isIntersecting)return;const f=i.target.yfx;seen.unobserve(i.target);
 if(!done(f)&&play(f)){try{localStorage.setItem(key(f),'1')}catch(e){}}}),{threshold:.6});
function check(node){const el=node.nodeType===3?node.parentElement:node;if(!el||el.nodeType!==1)return;
 const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t=node.nodeType===3?node:w.nextNode();
 while(t){const s=t.nodeValue,e=t.parentElement;
  if(s.length<300&&e&&!e.closest('textarea,input,select,button,script,style,[contenteditable="true"]')){const f=F.find(f=>f[1].test(s));if(f){e.yfx=f;seen.observe(e)}}
  if(node.nodeType===3)break;t=w.nextNode()}}
/* Effects on/off switch in Privacy & settings */
const box=document.querySelector('#settingsPanel .box');
if(box){const l=document.createElement('label');l.style.cssText='display:flex;justify-content:space-between;align-items:center;padding:12px 0';l.textContent='🎆 Festival effects';const t=document.createElement('input');t.type='checkbox';t.checked=!off();t.onchange=()=>{try{localStorage.setItem('yfx:off',t.checked?'0':'1')}catch(e){}};l.append(t);box.append(l)}
/* the user's own birthday, from the date of birth given at sign-up */
setTimeout(()=>{try{const k=Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k)),d=JSON.parse(localStorage.getItem(k)).user.user_metadata.date_of_birth,now=new Date();
 const md=String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'),f=F.find(f=>f[0]==='Birthday');
 if(d&&d.slice(5,10)===md&&!done(f)&&play(f))localStorage.setItem(key(f),'1')}catch(e){}},4000);
/* play straight away when the user sends a greeting as a post or comment */
function sent(el){for(let i=0;el&&el!==document.body&&i<4;i++,el=el.parentElement){const t=[...el.querySelectorAll('textarea,input[type=text],input:not([type])')].find(t=>t.value.trim());if(t){const f=F.find(f=>f[1].test(t.value));if(f)play(f);return}}}
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b)sent(b.parentElement)},true);
addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&e.target.matches&&e.target.matches('input'))sent(e.target.parentElement)},true);
new MutationObserver(m=>m.forEach(r=>{if(r.type==='characterData')check(r.target);else r.addedNodes.forEach(check)})).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
