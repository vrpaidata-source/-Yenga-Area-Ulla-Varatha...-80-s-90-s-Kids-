/* Yenga Area - client-side abuse warning filter
   WARNING ONLY: leaves buttons enabled; blocks only a flagged submission.
   Keep the same selectors used by the current dashboard. Server-side validation is still required.
*/
(()=>{'use strict';

/* Curated roots/phrases. Add new terms here after checking false positives. */
const BAD = [
  // English profanity / direct insults
  'fuck','fucking','fucker','motherfucker','fuck you','shit','bullshit','horseshit',
  'bitch','son of a bitch','bastard','asshole','arsehole','dickhead','dick','cock',
  'pussy','cunt','slut','whore','hoe','jerk off','jackass','dumbass','stfu','wtf',
  'gtfo',' kys ','kill yourself','go die','rape you','sexually assault',
  // Tamil script: common profanity / sexual abuse / direct degrading phrases
  'தேவிடியா','தேவடியா','தேவிடியாள்','புண்ட','புண்டை','புண்டமவனே','புண்டமவன்',
  'ஓத்த','ஒத்த','ஓத்தா','ஒத்தா','ஓத்துக்க','மயிரு','மயிறு','மயிர',
  'சுன்னி','சுன்ணி','சுன்ன','கூதி','கூத','கூதியா','கூதிமவனே','கூதிமவன்',
  'பொறுக்கி','பொறுக்கிப்பய','நாயே','நாய்பய','நாய்ப்பய','பன்னி','பன்றிப்பய',
  'தாயoli','தாயோளி','தேவிடியா பையன்','கேவலமானவன்','ஒழிஞ்சு போ','செத்துப்போ',
  'உன்னை கொன்றுவிடுவேன்','கொன்று விடுவேன்','கொலை செய்து விடுவேன்',
  // Tanglish: common transliterations and short forms
  'thevidiya','thevdiya','thevadiya','thevdi','pundai','punda','pundamavan',
  'otha','oththa','otha dei','otha da','othukudi','mayiru','mayiru da','mayir',
  'sunni','sunniya','koothi','koothi da','koothi paya','koothimavan',
  'porukki','porukki paya','naaye','naai paya','naiyae','panri paya',
  'thaayoli','thaayoli da','loosu koodhi','omala','ommala','oombu','oombuda',
  'poda thevdiya','poda punda','seththu po','saavu','unna konnuduven',
  // Common masked / abbreviated spellings are handled by MASKED below
  'fuck off','piece of shit','pieceofshit','you idiot','you moron','dumb bitch'
];

/* Common star-masked spellings, e.g. f**k, f***, p*nda, s***. */
const MASKED = [
  /f[*._-]{1,5}u?[*._-]{0,3}c[*._-]{0,3}k/i,
  /s[*._-]{2,6}t/i,
  /b[*._-]{1,5}t[*._-]{0,3}c[*._-]{0,3}h/i,
  /a[*._-]{1,5}s[*._-]{0,3}s[*._-]{0,3}h[*._-]{0,3}o[*._-]{0,3}l[*._-]{0,3}e/i,
  /p[*._-]{1,5}u[*._-]{0,3}n[*._-]{0,3}d[*._-]{0,3}a[*._-]{0,3}i?/i,
  /t[*._-]{1,5}h[*._-]{0,3}e[*._-]{0,3}v[*._-]{0,3}d[*._-]{0,3}i[*._-]{0,3}y[*._-]{0,3}a/i,
  /s[*._-]{1,5}u[*._-]{0,3}n[*._-]{0,3}n[*._-]{0,3}i/i,
  /k[*._-]{1,5}o[*._-]{0,3}o[*._-]{0,3}t[*._-]{0,3}h[*._-]{0,3}i/i
];

/* Tamil-script masking: strip inserted symbols/stars before checking these roots. */
const MASKED_TAMIL = ['புண்டை','புண்ட','தேவிடியா','தேவடியா','சுன்னி','சுன்ணி','கூதி','கூதிமவன்','ஓத்த','ஒத்த','மயிரு','தாயோளி'];
const compact=s=>normalize(s).replace(/[^\p{L}\p{M}\p{N}]/gu,'');

const PAIRS=[
  ['#postBody','#createPost'],
  ['#crTxt','#crGo'],
  ['#cmtBody','#cmtSend'],
  ['#messageBody','#sendMessage'],
  ['#pdIn','[data-a="send"]'],
  ['.cm-f input','.cm-f [data-a="ok"]'],['.cm-f input','.cm-f [data-c="ok"]'],
  ['#yaCBody, #yaCO .yo','#yaCP'],['#storyCaption','#storyUploadBtn']
];

const LETTER=/[\p{L}\p{M}\p{N}]/u;
const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase()
  .replace(/[\u200B-\u200F\uFEFF]/g,'')
  .replace(/[’‘`´]/g,"'");
const escapeRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

/* Match terms even when punctuation/spaces are inserted between letters.
   English terms use word boundaries; Tamil/Tanglish roots allow suffixes. */
const compiled=BAD.map(term=>{
  const t=normalize(term).trim();
  const parts=t.split(/\s+/).filter(Boolean).map(escapeRe);
  const body=parts.join('[\\s\\W_]*');
  const isAscii=/^[\x00-\x7F]+$/.test(t);
  return new RegExp((isAscii?'(?<![\\p{L}\\p{M}\\p{N}])':'')+body+(isAscii?'(?![\\p{L}\\p{M}\\p{N}])':''),'iu');
});
const bad=value=>{
  const t=normalize(value);
  if(!t.trim()) return false;
  if(MASKED.some(r=>r.test(t))) return true;
  const tight=compact(t);
  if(MASKED_TAMIL.some(term=>tight.includes(compact(term)))) return true;
  return compiled.some(r=>r.test(t));
};

const pairFor=el=>PAIRS.find(p=>{try{return el.matches(p[0])}catch(_){return false}});
function scope(el,btn){for(let n=el.parentElement;n;n=n.parentElement){let b;try{b=n.querySelector(btn)}catch(_){b=null}if(b)return{root:n,b}}return null}
function isBad(root,sel){let nodes=[];try{nodes=[...root.querySelectorAll(sel)]}catch(_){return false}return nodes.some(i=>bad(i.value??i.textContent))}
function check(input){
  const p=pairFor(input);if(!p)return false;
  const s=scope(input,p[1]);if(!s)return false;
  const blocked=isBad(s.root,p[0]);
  let pop=s.root.querySelector(':scope > .ytw');
  if(blocked){
    s.b.dataset.ytw='1';s.b.setAttribute('aria-invalid','true');
    if(!pop){pop=document.createElement('div');pop.className='ytw';pop.setAttribute('role','alert');
      pop.textContent='⚠️ நீங்கள் எழுதிய உரையில் தவறான அல்லது இழிவான சொல் இருக்கலாம். தயவுசெய்து திருத்தவும்.';
      pop.style.cssText='background:#fff3d6;color:#3a2600;border:1.5px solid #e0a100;border-radius:12px;padding:8px 12px;margin:8px 0;font:600 14px system-ui';s.root.appendChild(pop)}
  }else{
    if(s.b.dataset.ytw){delete s.b.dataset.ytw;s.b.removeAttribute('aria-invalid')}
    if(pop)pop.remove();
  }
  return blocked;
}

document.addEventListener('input',e=>check(e.target),true);
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
window.addEventListener('click',e=>{
  for(const [sel,btn] of PAIRS){let b;try{b=e.target.closest&&e.target.closest(btn)}catch(_){b=null}if(!b)continue;
    for(let n=b.parentElement;n;n=n.parentElement){let i;try{i=n.querySelector(sel)}catch(_){i=null}if(i){if(check(i))stop(e);return}}
  }
},true);
window.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&pairFor(e.target)&&check(e.target))stop(e)},true);

/* Expose a tiny test hook for local QA only; it does not send or store user text. */
window.YAU_TYPE_CHECK=bad;
})();
