/* Yenga Area shared image clone compressor
   Original File object is never modified. Only the generated WebP clone is uploaded. */
(()=>{
 const TARGET=150*1024, SOFT=180*1024, HARD=600*1024, MINQ=.46, MAX_EDGE=1280;
 const blob=(canvas,q)=>new Promise(resolve=>canvas.toBlob(resolve,'image/webp',q));
 async function compress(file,max){
  if(!file || !/^image\/(jpeg|png|webp|avif|bmp)$/i.test(file.type)){
   if(file && /^image\//i.test(file.type)) throw new Error('இந்த image format compress செய்ய ஆதரவு இல்லை. JPG / PNG / WebP பயன்படுத்துங்கள்.');
   return file;
  }
  let bmp;
  try{bmp=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch(e){throw new Error('இந்தப் படத்தை phone-ல் decode செய்ய முடியவில்லை. JPG / PNG / WebP ஆக மாற்றி மீண்டும் முயற்சிக்கவும்.')}
  try{
   const origW=bmp.width,origH=bmp.height;
   if(!origW||!origH)throw new Error('படத்தின் அளவைப் படிக்க முடியவில்லை.');
   let scale=Math.min(1,(max||MAX_EDGE)/Math.max(origW,origH));
   // For 150–350 KB originals, aim for at least 25% reduction.
   const smallOriginal=file.size>=150*1024 && file.size<=350*1024;
   const goal=smallOriginal?Math.min(SOFT,file.size*.75):TARGET;
   let best=null, bestSize=Infinity;
   for(let pass=0;pass<9;pass++){
    const w=Math.max(1,Math.round(origW*scale)),h=Math.max(1,Math.round(origH*scale));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{alpha:true});if(!ctx)throw new Error('Image canvas கிடைக்கவில்லை.');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(bmp,0,0,w,h);
    for(const q of [.88,.82,.76,.70,.64,.58,.52,MINQ]){
     const b=await blob(c,q);if(!b)continue;
     if(b.size<bestSize){best=b;bestSize=b.size}
     if(b.size<=goal)break;
    }
    if(best && best.size<=goal)break;
    if(best && best.size<=HARD && scale<=.55)break;
    scale*=.82;
   }
   if(!best)throw new Error('Compressed image உருவாக்க முடியவில்லை.');
   // Keep the best clone even when a very complex image cannot reach the target.
   const out=new File([best],(file.name.replace(/\.[^.]+$/,'')||'image')+'.webp',{type:'image/webp',lastModified:Date.now()});
   Object.defineProperty(out,'yauCompression',{value:{originalBytes:file.size,compressedBytes:out.size,targetBytes:goal,withinHardLimit:out.size<=HARD}});
   return out;
  } finally {if(bmp.close)bmp.close()}
 }
 window.YAU_IMAGE_PACK=compress;
 // Keep existing video compression intact; route every existing image squeeze through this clone engine.
 const previous=window.yauSqueeze;
 window.yauSqueeze=async function(file,max,q){
  if(file && /^image\//i.test(file.type))return compress(file,max);
  return previous?previous(file,max,q):file;
 };
})();
