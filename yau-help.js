/* Dashboard-ல 🤖 உதவி button */
(()=>{'use strict';
const AGENT='https://yenga-area-agent.vrpaidata.workers.dev';
if(!AGENT)return;
const history=[];let busy=false;
const css=document.createElement('style');
css.textContent='#yhaB{position:fixed;right:14px;bottom:86px;z-index:90;border:0;border-radius:99px;padding:11px 15px;background:#FFC857;color:#122;font:700 15px system-ui;box-shadow:0 4px 14px #0005}#yhaP{position:fixed;left:0;right:0;bottom:0;margin:auto;max-width:480px;height:75dvh;z-index:100;display:none;flex-direction:column;background:#0B3B3C;color:#fff;border-radius:20px 20px 0 0;font:15px system-ui}#yhaP.on{display:flex}#yhaP header{display:flex;justify-content:space-between;align-items:center;padding:12px;position:static;background:none}#yhaP button{border:0;border-radius:99px;padding:8px 13px;font:inherit;background:#FFC857;color:#122}#yhaN{font-size:12px;color:#cfe6e3;padding:0 12px 8px}#yhaL{flex:1;overflow:auto;padding:0 12px;display:flex;flex-direction:column;gap:8px}.yhaM{max-width:85%;padding:10px 12px;border-radius:14px;background:#10494a;white-space:pre-wrap;overflow-wrap:anywhere;align-self:flex-start}.yhaM.u{align-self:flex-end;background:#FFC857;color:#122}#yhaF{display:flex;gap:8px;padding:10px}#yhaT{flex:1;min-width:0;border:0;border-radius:99px;padding:11px 14px;font-size:16px;background:#fff!important;color:#122!important;-webkit-text-fill-color:#122;caret-color:#122}#yhaT::placeholder{color:#667;-webkit-text-fill-color:#667}';
css.textContent+='#yhaB.inHead{position:static;width:40px;height:40px;padding:0;box-shadow:none;flex:none}';
document.head.appendChild(css);
document.body.insertAdjacentHTML('beforeend','<button id="yhaB" type="button">🤖 உதவி</button><section id="yhaP" aria-label="Help"><header><b>🤖 Yenga Area உதவி</b><button type="button" id="yhaR" style="margin-left:auto;margin-right:8px">🗑 Clear</button><button type="button" id="yhaX" aria-label="Close">✕</button></header><div id="yhaN">🔒 உங்க பாதுகாப்புக்காக, தொந்தரவு / ஆபத்து சம்பந்தப்பட்ட messages-ஐ Yenga Area admin பார்க்கலாம்.</div><div id="yhaL" aria-live="polite"></div><div id="yhaC" style="display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 0"></div><form id="yhaF"><input id="yhaT" maxlength="1500" placeholder="கேளுங்க..." aria-label="Message"><button>Send</button></form></section>');
const $=id=>document.getElementById(id);
const head=document.querySelector('#app header .actions');
if(head){const b=$('yhaB');b.className='inHead';b.textContent='🤖';b.title='உதவி';b.setAttribute('aria-label','உதவி');head.prepend(b)}
function bubble(t,me){const d=document.createElement('div');d.className='yhaM'+(me?' u':'');d.textContent=t;$('yhaL').append(d);$('yhaL').scrollTop=1e9;return d}
bubble('வணக்கம்! என்ன உதவி வேணும்? யாராவது உங்களை தொந்தரவு பண்றாங்களா, இல்ல தவறா பயன்படுத்துறாங்களா? தயங்காம சொல்லுங்க.');
/* FAQ: AI இல்லாம பதில். புது கேள்வி / spelling-ஐ q list-ல சேருங்க */
const DANGER=/harass|torture|thol+ai|தொந்தரவு|தொல்லை|mirat|மிரட்ட|blackmail|threat|abuse|nude|saaga|saavu|suicide|\bdie\b|சாக|தற்கொலை|bayam|பயம்|scam|emaath|ematt|ஏமாத்|ஏமாற்ற|panam|paisa|பணம்|help me|காப்பாத்|⚠️/i;
const FAQ=[
 {q:['Photo எப்படி post பண்றது?','photo eppadi post panrathu','how to post a photo'],a:'கீழே Create (+) அழுத்தி, text எழுதி, PHOTO-ல படம் சேர்த்து, யார் பார்க்கணும்னு தேர்ந்தெடுத்து Post அழுத்துங்க.'},
 {q:['Password மறந்துட்டேன்','password maranthutten','forgot password'],a:'Sign In page-ல "Forgot Password?" அழுத்துங்க.'},
 {q:['ஒருத்தரை எப்படி block பண்றது?','eppadi block panrathu','how to block someone'],a:'Post menu-ல அல்லது Chat-ல "Block" அழுத்துங்க.'},
 {q:['Post-ஐ எப்படி report பண்றது?','eppadi report panrathu','how to report a post'],a:'Post menu-ல "Report" அழுத்துங்க.'},
 {q:["Yenga Area-னா என்ன?", "yenga area na enna", "what is yenga area"],a:"1980-1999-ல பிறந்தவங்களுக்கான Tamil / English social network. Profile உருவாக்கி, பழைய நண்பர்களோட சேர்ந்து, post, photo, story, message பகிரலாம்."},
 {q:["யார் சேரலாம்?", "yaar join pannalam", "age limit", "who can join"],a:"1 ஜனவரி 1980 முதல் 31 டிசம்பர் 1999 வரை பிறந்தவங்க மட்டும். தவறான பிறந்த தேதி கொடுத்தா நிரந்தரத் தடை."},
 {q:["Sign Up எப்படி பண்றது?", "sign up eppadi panrathu", "how to sign up", "account eppadi create panrathu"],a:"yengaarea.in-ல \"Sign Up\" அழுத்தி விவரங்கள் கொடுத்து, Terms & Privacy-ஐ ஏத்துக்கோங்க. \"Continue with Google\" மூலமாவும் சேரலாம்."},
 {q:["Website எப்போ திறந்திருக்கும்?", "site timing", "website eppo open", "opening hours"],a:"தினமும் காலை 5:30 முதல் இரவு 9:00 வரை (IST)."},
 {q:["எத்தனை account வெச்சுக்கலாம்?", "ethana account vechikalam", "phone tholanjiduchu", "device change"],a:"ஒருவருக்கு ஒரு account, ஒரு நேரத்துல ஒரு device மட்டும். Device தொலைஞ்சா vrpaidata@gmail.com-க்கு எழுதுங்க."},
 {q:["Mobile number verify எப்படி?", "mobile verify eppadi", "missed call verify"],a:"Sign up-ல கொடுத்த உங்க சொந்த number-ல இருந்து missed call கொடுக்கச் சொல்லலாம். Operator charge இருந்தா உங்களுடையது."},
 {q:["என் email, mobile மத்தவங்களுக்கு தெரியுமா?", "mobile number theriyuma", "is my data private"],a:"Email, mobile number, பிறந்த தேதி மத்த members-க்கு காட்டப்படாது. Data விற்கப்படாது. முழு விவரம்: privacy.html"},
 {q:["Location ஏன் கேக்குது?", "location yen kekkuthu", "why location"],a:"நீங்க location button அழுத்தினா மட்டும் கேக்கும்; அருகில் உள்ள posts காட்ட. GPS OpenStreetMap-க்கு அனுப்பி area பெயர் சேமிக்கப்படும். மறுக்கலாம்."},
 {q:["Account எப்படி delete பண்றது?", "account eppadi delete panrathu", "delete my account"],a:"Privacy settings-ல account delete (DELETE-னு type பண்ணணும்). Safety / சட்டப் பதிவுகள் சுமார் 6 மாதம் இருக்கலாம்."},
 {q:["என்ன post பண்ணக்கூடாது?", "rules enna", "what is not allowed"],a:"தொந்தரவு, மிரட்டல், morph படம், ஆபாசம், வன்முறை, சாதி / மத வெறுப்பு, மோசடி, அனுமதி இல்லாம மத்தவங்க விவரம், அரசியல் பிரச்சாரம், spam கூடாது. முழு விவரம்: terms.html"},
 {q:["என் post ஏன் remove ஆச்சு?", "post yen remove achu", "appeal eppadi"],a:"விதிமுறை மீறினா post மறைக்கப்படலாம் / account தடை ஆகலாம். தப்புனு நினைச்சா Grievance Officer-க்கு எழுதுங்க: vrpaidata@gmail.com"},
 {q:["Admin-ஐ எப்படி contact பண்றது?", "admin contact", "complaint eppadi kudukkurathu", "grievance officer"],a:"Grievance Officer: Mr. N. Viknesh, vrpaidata@gmail.com. 24 மணி நேரத்துல புகார் பெற்றதை உறுதி செய்வாங்க; 15 நாளுக்குள்ள தீர்க்க முயற்சி பண்ணுவாங்க."}
];
const norm=t=>t.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{Z}\s]/gu,'');
const words=t=>new Set(t.toLowerCase().split(/[\s?.,!-]+/).filter(w=>w.length>2));
const faqExact=t=>FAQ.find(f=>f.q.some(q=>norm(q)===norm(t)));
function suggest(t){
  /* சின்ன "எப்படி" வகை கேள்விக்கு மட்டும்; புகார் நேரா AI-க்கு போகணும் */
  if(t.length>60||DANGER.test(t)||!/how|what|who|why|when|eppadi|epdi|eppo|enna|yaar|yen|enga|mudiyuma|எப்படி|எங்க|என்ன|யார்|ஏன்|எப்போ|\?/i.test(t))return[];
  const u=words(t);
  return FAQ.map(f=>({f,n:Math.max(...f.q.map(q=>[...words(q)].filter(w=>u.has(w)&&!/^(how|what|who|why|when|the|can|is|my|to|eppadi|epdi|eppo|enna|yen|panrathu|எப்படி|பண்றது|என்ன|ஏன்|எப்போ|yenga|area)$/.test(w)).length))}))
    .filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,3).map(x=>x.f);
}
function choices(text,list){
  bubble(text,true);const d=bubble('நீங்க இதை கேக்குறீங்களா?');
  const add=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='display:block;margin-top:6px';b.onclick=()=>{if(busy)return;d.remove();fn()};d.append(b)};
  list.forEach(f=>add(f.q[0],()=>bubble(f.a)));
  add('வேற கேள்வி, AI கிட்ட கேளு',()=>send(text,true,true));
  $('yhaL').scrollTop=1e9;
}
async function send(text,skip,shown){
  if(!text||busy)return;
  if(!skip){
    const hit=faqExact(text);
    if(hit){bubble(text,true);bubble(hit.a);return}
    const list=suggest(text);
    if(list.length){choices(text,list);return}
  }
  busy=true;
  history.push({role:'user',content:text});if(!shown)bubble(text,true);const w=bubble('...');
  try{
    const s=await window.__sb.auth.getSession(),token=s.data.session&&s.data.session.access_token;
    const r=await fetch(AGENT+'/api/chat',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({messages:history.slice(-8)})});
    const j=await r.json();if(!r.ok)throw new Error(j.error);
    history.push({role:'assistant',content:j.reply});w.textContent=j.reply;
  }catch(e){history.pop();w.textContent='⚠️ Agent இப்போ கிடைக்கல. ஆபத்துன்னா: 112 · பெண்கள் 181 · குழந்தைகள் 1098 · Cyber crime 1930'}
  busy=false;$('yhaL').scrollTop=1e9;
}
$('yhaF').onsubmit=e=>{e.preventDefault();const t=$('yhaT').value.trim();if(busy)return;$('yhaT').value='';send(t)};
['Photo எப்படி post பண்றது?','Password மறந்துட்டேன்','⚠️ யாரோ தொந்தரவு பண்றாங்க'].forEach(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>send(t);$('yhaC').append(b)});
$('yhaR').onclick=()=>{if(busy)return;history.length=0;while($('yhaL').children.length>1)$('yhaL').lastChild.remove()};
$('yhaX').onclick=()=>$('yhaP').classList.remove('on');
$('yhaB').onclick=()=>$('yhaP').classList.add('on');
/* rules மீறின post / comment-க்கு member-க்கு warning */
function warn(w){
  if($('yhaW'))return;
  const d=document.createElement('div');d.id='yhaW';d.setAttribute('role','alert');
  d.style.cssText='position:fixed;left:12px;right:12px;top:80px;margin:auto;max-width:440px;z-index:110;background:#fff3d6;color:#3a2600;border:2px solid #e0a100;border-radius:14px;padding:14px;font:15px system-ui';
  d.innerHTML='⚠️ உங்க சமீபத்திய post / comment community விதிமுறைகளுக்கு எதிரா இருக்கலாம். <a href="./terms.html">விதிமுறைகள்</a><br><button type="button" style="margin-top:10px;border:0;border-radius:99px;padding:8px 16px;background:#0B3B3C;color:#fff">சரி</button>';
  if(w){const p=document.createElement('p');p.style.cssText='overflow-wrap:anywhere;background:#fff;border-radius:8px;padding:8px';p.textContent='“'+(w.text||'(photo / video post)')+'” — '+(w.reason||'');d.insertBefore(p,d.querySelector('button'))}
  d.querySelector('button').onclick=()=>d.remove();document.body.appendChild(d);
}
setInterval(async()=>{const a=document.getElementById('app');if(document.hidden||!window.__sb||!a||a.classList.contains('hidden'))return;
  const r=await window.__sb.rpc('yau_my_warning_info');if(r.data)warn(r.data);else if(r.error){const o=await window.__sb.rpc('yau_my_warning');if(o.data===true)warn()}},30000);
/* login ஆன பிறகு மட்டும் button காட்டு */
setInterval(()=>{const a=document.getElementById('app'),on=a&&!a.classList.contains('hidden');$('yhaB').hidden=!on},1000);
})();
