'use strict';
// Unmarked non-default presets in older personal decks remain deliberate choices.
// Demo decks originally assigned one preset per sample, including on first launch.
function deckArtMode(d){
 if(d?.coverKind==='custom'&&validCoverImage(d.coverImage))return 'custom';
 if(['commander','preset'].includes(d?.coverKind))return d.coverKind;
 return d?.art>0&&d.id!=='d'+d.art?'preset':'commander'
}
const coverFocus=d=>Number.isFinite(d?.coverY)?Math.max(0,Math.min(100,d.coverY)):35;
const stockArt=d=>'deck'+([0,1,2,3].includes(d?.art)?d.art:0)+'.webp';
function validCoverImage(x){
 return typeof x==='string'&&x.length<=60000&&/^data:image\/(?:jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(x)
}
function validateDeckCover(d){
 if(d.coverKind!=null&&!['preset','commander','custom'].includes(d.coverKind))throw Error();
 if((d.coverKind==='custom'||d.coverImage!=null)&&!validCoverImage(d.coverImage))throw Error();
 if(d.coverY!=null&&(!Number.isInteger(d.coverY)||d.coverY<0||d.coverY>100))throw Error()
}
function deckCover(d,cls=''){
 return `<img class="${cls}" style="object-position:50% ${coverFocus(d)}%" alt="" src="${stockArt(d)}" data-deck="${esc(d.id)}" data-theory="${d.items?'1':'0'}" onload="this.onload=null;fillDeckCover(this)">`
}
function fillDeckCover(el){
 const d=(el.dataset.theory==='1'?theory:deck)(el.dataset.deck);
 if(d)paintDeckCover(el,d)
}
const coverJobs=new Map(),coverMemo=new Map();
function coverRef(d){
 if(!d.id||d.items)return null;
 return db.cards.find(c=>c.s&&c.num&&has(c,d.id)&&nameKey(c.n)===nameKey(d.cmd))
}
async function coverSource(d){
 const n=d.cmd.trim(),ref=coverRef(d),key=nameKey(n)+(ref?'|'+collectorKey(ref.s,ref.num):'');
 if(coverMemo.has(key))return coverMemo.get(key);
 if(coverJobs.has(key))return coverJobs.get(key);
 const job=(async()=>{
  const cacheKey=new URL('./deck-cover/'+encodeURIComponent(key),document.baseURI).href;
  let cache;
  try{
   cache=await caches.open('df-deck-covers-1');
   const hit=await cache.match(cacheKey);
   if(hit?.ok)return {blob:await hit.blob(),credit:decodeURIComponent(hit.headers.get('X-Credit')||'')}
  }catch{}
  let art;
  if(ref){
   const match=await readPrint(ref).catch(()=>null);
   if(match?.name&&nameKey(match.name)===nameKey(n))art=portraitSource(match)
  }
  if(!art)art=await resolvePortrait(n);
  if(!art?.src)return null;
  const url=art.src,credit=art.credit||'';
  let blob;
  try{
   const shared=await caches.open('df-art-1');
   const hit=await shared.match(url);if(hit?.ok)blob=await hit.blob()
  }catch{}
  if(!blob&&!useLocal()){
   try{
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
    if(res.ok&&res.headers.get('content-type')?.startsWith('image/'))blob=await res.blob()
   }catch{}
  }
  if(!blob)return useLocal()?null:{url,credit};
  if(cache)try{
   await cache.put(cacheKey,new Response(blob,{headers:{'X-Credit':encodeURIComponent(credit)}}));
   const keys=await cache.keys();
   for(const k of keys.slice(0,Math.max(0,keys.length-100)))await cache.delete(k)
  }catch{}
  return {blob,credit}
 })().finally(()=>coverJobs.delete(key));
 coverJobs.set(key,job);
 const result=await job;
 if(result?.blob){
  if(coverMemo.size>=32)coverMemo.delete(coverMemo.keys().next().value);
  coverMemo.set(key,result)
 }
 return result
}
async function paintDeckCover(el,d,note){
 const token=el.coverToken=Symbol(),kind=deckArtMode(d);
 const current=()=>el.isConnected&&el.coverToken===token;
 const say=msg=>{if(note&&current())note.textContent=msg};
 const missing=()=>say(useLocal()?'Using a built-in cover until the artwork is saved.':'Using a built-in cover. Check the commander name or try again online.');
 el.style.objectPosition='50% '+coverFocus(d)+'%';
 if(kind==='preset'){say('Built-in artwork');return}
 if(kind==='commander'&&!d.cmd.trim()){say('Enter a commander to preview the artwork.');return}
 say(kind==='custom'?'Loading image…':'Finding commander art…');
 try{
  const art=kind==='custom'?{url:d.coverImage}:await coverSource(d);
  if(!current())return;
  if(!art)return missing();
  const img=new Image();img.referrerPolicy='no-referrer';
  const src=art.blob?URL.createObjectURL(art.blob):art.url;
  const release=()=>{if(art.blob)URL.revokeObjectURL(src)};
  img.onerror=()=>{release();missing()};
  img.onload=()=>{
   if(!current()){release();return}
   el.onload=()=>{el.onload=null;release()};
   el.onerror=()=>{release();el.onerror=el.onload=null;el.src=stockArt(d);missing()};
   el.referrerPolicy='no-referrer';el.src=src;
   say(kind==='custom'?'Saved with the deck on this device.':(art.credit?'Art by '+art.credit+' · Scryfall':'Commander art from Scryfall'))
  };
  img.src=src
 }catch{missing()}
}
function coverEditor(d){
 return `<section id="coverEditor">
 <label>Cover art<select id="coverKind" name="coverKind">${optList([['commander','Commander art'],['custom','Custom image'],['preset','Built-in artwork']],deckArtMode(d))}</select></label>
 <div class="coverPreview"><img id="coverImage" src="${stockArt(d)}" alt="Deck cover preview"><div><b id="coverName" class="ell"></b><span class="ell" id="coverCmd"></span></div></div>
 <small id="coverNote" role="status"></small>
 <div class="covers" id="coverPresets">${['Dragon','Pirate','Elf','Mage'].map((n,i)=>`<label class="cover"><input type="radio" name="art" aria-label="${n}" value="${i}" ${(d?.art??0)===i?'checked':''}><img src="deck${i}.webp" alt="${n}"></label>`).join('')}</div>
 <label class="coverPick" id="coverPick">${icon('plus',17)}<span id="coverAction">Choose image</span><input type="file" id="coverFile" accept="image/*" aria-label="Choose cover image"></label>
 <label id="coverPosition">Vertical position<input type="range" name="coverY" value="${coverFocus(d)}" min="0" max="100"></label>
 </section>`
}
async function smallCover(file){
 if(!file||file.size>25000000||!/^image\/(jpeg|png|webp|gif|avif|heic|heif|bmp)$/i.test(file.type))throw Error('Choose a photo up to 25 MB. JPEG, PNG and WebP work best.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;await img.decode();
  const canvas=document.createElement('canvas'),w=img.naturalWidth,h=img.naturalHeight;
  let scale=Math.min(1,1000/w,1300/h);
  for(const quality of [.85,.77,.72,.68,.64,.6]){
   canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#191a20';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   let result=canvas.toDataURL('image/webp',quality);
   if(!result.startsWith('data:image/webp;'))result=canvas.toDataURL('image/jpeg',quality);
   if(validCoverImage(result))return result;
   scale*=.79
  }
 }catch{}finally{URL.revokeObjectURL(url)}
 throw Error('Could not read that image. Try a JPEG or PNG.')
}
function wireDeckCover(d){
 const form=$('form'),fields=form.elements,kind=$('coverKind'),note=$('coverNote'),el=$('coverImage'),picker=$('coverFile');
 let timer;
 form.customCover=d?.coverImage||'';
 function title(){
  $('coverName').textContent=fields.n.value.trim()||'New deck';
  $('coverCmd').textContent=fields.cmd.value.trim()
 }
 function preview(){
  clearTimeout(timer);if(!form.isConnected)return;
  const custom=kind.value==='custom',presets=kind.value==='preset';
  $('coverPick').hidden=!custom;$('coverPresets').hidden=!presets;
  $('coverAction').textContent=form.customCover?'Replace image':'Choose image';
  $('coverPosition').hidden=custom&&!form.customCover;
  title();
  const data={...d,cmd:fields.cmd.value,art:+fields.art.value,coverKind:kind.value,coverY:+fields.coverY.value,coverImage:form.customCover};
  el.coverToken=null;el.onload=el.onerror=null;el.src=stockArt(data);
  if(custom&&!form.customCover){note.textContent='Choose a photo from your device. It stays local.';return}
  paintDeckCover(el,data,note)
 }
 fields.n.oninput=title;
 fields.cmd.oninput=()=>{title();if(kind.value==='commander'){el.coverToken=null;clearTimeout(timer);timer=setTimeout(preview,750)}};
 fields.cmd.onchange=preview;
 fields.coverY.oninput=()=>el.style.objectPosition='50% '+fields.coverY.value+'%';
 kind.onchange=preview;
 for(const radio of form.querySelectorAll('[name="art"]'))radio.onchange=preview;
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  picker.value='';picker.disabled=true;form.readingCover=true;note.textContent='Preparing image…';
  try{
   const photo=await smallCover(file);if(!form.isConnected)return;
   form.customCover=photo;fields.coverY.value='50';preview()
  }catch(e){if(form.isConnected)note.textContent=e.message}
  finally{picker.disabled=false;form.readingCover=false}
 };
 form.refreshCover=preview;preview()
}
function coverSettings(f,form){
 const coverKind=f.get('coverKind');
 if(form.readingCover)throw Error('Wait for the image to finish loading.');
 if(coverKind==='custom'&&!validCoverImage(form.customCover))throw Error('Choose an image or switch to commander art.');
 return {coverKind,coverY:+f.get('coverY'),coverImage:coverKind==='custom'?form.customCover:undefined}
}
