/* Festival surprise: plays when a greeting appears on screen (chat, reply, comment, post, story text). Once per festival per day. */
(function(){
const F=[["Tamil புத்தாண்டு","tamil new year|puthandu|தமிழ் புத்தாண்டு|சித்திரை","🌼🥭🪔"],["New Year","new year|புத்தாண்டு","🎉🎊✨"],["Pongal","pongal|பொங்கல்","🌾🍯☀️🐄"],["Republic Day","republic day|குடியரசு தின","🇮🇳🕊️"],["Independence Day","independence day|சுதந்திர தின","🇮🇳🕊️"],["Ramzan","ramzan|ramadan|eid|ரமலான்|ரம்ஜான்","🌙⭐🕌"],["Vinayagar Chaturthi","vinayagar chaturthi|விநாயகர் சதுர்த்தி","🐘🌺🥟"],["Ayudha Pooja","ayudha po+ja|ஆயுத பூஜை","🛠️🌼📚"],["Deepavali","deepavali|diwali|தீபாவளி","🪔🎆🍬"],["Christmas","christmas|xmas|கிறிஸ்துமஸ்","🎄🎅❄️⭐"],["Birthday","birthday|பிறந்த ?நாள்","🎂🎈🎁"]]
.map(([name,w,em])=>[name,new RegExp('(happy|இனிய)\\s+('+w+')(?![a-z])|('+w+')\\s*(wishes|vazh?th?[a-z]*|(நல்)?\\s*வாழ்த்து)','i'),em]);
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
x.globalCompositeOperation='source-over';x.globalAlpha=Math.max(0,Math.min(1,(n-200)/80,(700-n)/90));x.textAlign='center';x.fillStyle='#ffe39a';x.shadowColor='#f4a825';x.shadowBlur=20;x.font=`bold ${Math.min(34,W/12)}px sans-serif`;x.fillText('Happy '+title+(title==='New Year'?' 2027':'')+' ✨',W/2,H*.55,W-24);x.shadowBlur=0;x.textAlign='left';
if(p.length&&n<760)requestAnimationFrame(tick);else{x.clearRect(0,0,W,H);run=0;p=[];c.remove()}}
function play(f){if(run||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;document.body.appendChild(c);effect(f[2],f[0]);return true}
const key=f=>'yfx:'+f[0]+':'+new Date().toDateString();
const done=f=>{try{return localStorage.getItem(key(f))}catch(e){return null}};
const seen=new IntersectionObserver(list=>list.forEach(i=>{if(!i.isIntersecting)return;const f=i.target.yfx;seen.unobserve(i.target);
 if(!done(f)&&play(f)){try{localStorage.setItem(key(f),'1')}catch(e){}}}),{threshold:.6});
function check(node){const el=node.nodeType===3?node.parentElement:node;if(!el||el.nodeType!==1)return;
 const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t=node.nodeType===3?node:w.nextNode();
 while(t){const s=t.nodeValue,e=t.parentElement;
  if(s.length<300&&e&&!e.closest('textarea,input,select,button,script,style,[contenteditable="true"]')){const f=F.find(f=>f[1].test(s));if(f){e.yfx=f;seen.observe(e)}}
  if(node.nodeType===3)break;t=w.nextNode()}}
new MutationObserver(m=>m.forEach(r=>{if(r.type==='characterData')check(r.target);else r.addedNodes.forEach(check)})).observe(document.body,{childList:true,subtree:true,characterData:true});
})();
