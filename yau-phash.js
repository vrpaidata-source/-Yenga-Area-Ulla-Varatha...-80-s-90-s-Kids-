/* Block பண்ணின photo-வோட ஒத்த upload-ஐ admin-க்கு அனுப்பும். Post feed-லயே இருக்கும். */
(()=>{'use strict';
async function yauDhash(blob){const im=await createImageBitmap(blob),c=document.createElement("canvas");c.width=72;c.height=64;const g=c.getContext("2d");g.drawImage(im,0,0,72,64);const d=g.getImageData(0,0,72,64).data;let h=0n;for(let y=0;y<8;y++){const v=[];for(let x=0;x<9;x++){let s=0;for(let j=0;j<8;j++)for(let i=0;i<8;i++){const p=((y*8+j)*72+x*8+i)*4;s+=d[p]*3+d[p+1]*6+d[p+2]}v.push(s)}for(let x=0;x<8;x++)h=(h<<1n)|(v[x]>v[x+1]?1n:0n)}return h.toString(16).padStart(16,"0")}
let file=null;
document.addEventListener('change',e=>{const f=e.target&&e.target.files&&e.target.files[0];if(e.target.type==='file')file=f&&f.type.startsWith('image/')?f:null},true);
const st=document.getElementById('status');
if(st)new MutationObserver(async()=>{if(st.textContent!=='Posted!'||!file)return;const f=file;file=null;
  try{const r=await window.__sb.rpc('yau_check_image',{p_hash:await yauDhash(f)});if(r.error)console.warn('image check',r.error.message)}catch(e){console.warn('image check',e)}
}).observe(st,{childList:true,characterData:true,subtree:true});
})();
