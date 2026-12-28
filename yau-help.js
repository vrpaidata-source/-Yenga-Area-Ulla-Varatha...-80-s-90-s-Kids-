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
async function send(text){
  if(!text||busy)return;busy=true;
  history.push({role:'user',content:text});bubble(text,true);const w=bubble('...');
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
function warn(){
  if($('yhaW'))return;
  const d=document.createElement('div');d.id='yhaW';d.setAttribute('role','alert');
  d.style.cssText='position:fixed;left:12px;right:12px;top:80px;margin:auto;max-width:440px;z-index:110;background:#fff3d6;color:#3a2600;border:2px solid #e0a100;border-radius:14px;padding:14px;font:15px system-ui';
  d.innerHTML='⚠️ உங்க சமீபத்திய post / comment community விதிமுறைகளுக்கு எதிரா இருக்கலாம். <a href="./terms.html">விதிமுறைகள்</a><br><button type="button" style="margin-top:10px;border:0;border-radius:99px;padding:8px 16px;background:#0B3B3C;color:#fff">சரி</button>';
  d.querySelector('button').onclick=()=>d.remove();document.body.appendChild(d);
}
setInterval(async()=>{const a=document.getElementById('app');if(document.hidden||!window.__sb||!a||a.classList.contains('hidden'))return;
  const r=await window.__sb.rpc('yau_my_warning');if(r.data===true)warn()},30000);
/* login ஆன பிறகு மட்டும் button காட்டு */
setInterval(()=>{const a=document.getElementById('app'),on=a&&!a.classList.contains('hidden');$('yhaB').hidden=!on},1000);
})();
