'use strict';
// Store only preferences with a seat. Art and lookups are shared across redraws.
const portraits=new Map(),portraitJobs=new Map(),portraitMisses=new Map();
const seatArtMode=p=>['color','partner','commander'].includes(p?.background)?p.background:'commander';
const artAmount=p=>Number.isFinite(p?.brightness)?Math.min(90,Math.max(25,p.brightness)):72;
const artFrame=p=>Number.isFinite(p?.frame)?Math.max(0,Math.min(100,p.frame)):50;
function stylePortrait(host,p){
 host.style.setProperty('--artStrength',artAmount(p)/100);
 host.style.setProperty('--artFrame',artFrame(p)+'%')
}
const artName=p=>seatArtMode(p)==='color'?'':(seatArtMode(p)==='partner'?p.partner:p.cmd)?.trim()||'';
function portraitSource(d){
 const face=d?.card_faces?.[0],images=d?.image_uris||face?.image_uris;
 const safe=url=>typeof url==='string'&&url.startsWith('https://cards.scryfall.io/')?url:'';
 const normal=safe(images?.normal);
 const src=safe(images?.art_crop)||(normal.includes('/normal/')?normal.replace('/normal/','/art_crop/'):'');
 return src||normal?{src,normal,credit:face?.artist||d.artist||''}:null
}
async function resolvePortrait(name){
 const key=nameKey(name);
 if(portraits.has(key))return portraits.get(key);
 if(portraitJobs.has(key))return portraitJobs.get(key);
 const offline=useLocal();
 if(portraitMisses.get(key+offline)>Date.now())return null;
 const job=(async()=>{
  const [stored]=await localPrints([{name}]).catch(()=>[]);
  let art=portraitSource(stored);
  if(!art&&!offline){
   const exact=await readPrint({n:name}).catch(()=>null);
   if(exact&&nameKey(exact.name)===key)art=portraitSource(exact);
   if(!art){
    const answer=await requestCard('collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:[{name:name.split(' // ')[0]}]})}).catch(()=>null);
    const card=answer?.data?.find(d=>nameKey(d.name)===key);
    if(card){rememberPrint(card,true);art=portraitSource(card)}
   }
  }
  if(art){
   if(portraits.size>=48)portraits.delete(portraits.keys().next().value);
   portraits.set(key,art)
  }else portraitMisses.set(key+offline,Date.now()+45000);
  return art
 })().finally(()=>portraitJobs.delete(key));
 portraitJobs.set(key,job);return job
}
async function paintPortrait(host,p,note){
 const name=artName(p),token=Symbol();
 host.paintKey=token;host.paintName=name;host.replaceChildren();
 stylePortrait(host,p);
 const current=()=>host.paintKey===token&&host.isConnected;
 const status=msg=>{if(note&&current())note.textContent=msg};
 if(!name){status(seatArtMode(p)==='color'?'Using the player color.':'Choose a deck or enter a commander name.');return}
 status('Finding artwork…');
 const fail=()=>status(useLocal()?'Art isn’t saved on this device. Player color will be used.':'Art unavailable. Check the full card name or try again online.');
 try{
  const art=portraits.get(nameKey(name))||await resolvePortrait(name);
  if(!current())return;
  if(!art)return fail();
  const img=new Image();img.alt='';img.referrerPolicy='no-referrer';img.draggable=false;
  const sources=[art.src,art.normal].filter(Boolean);
  const next=async()=>{
   if(!current())return;
   const url=sources.shift();if(!url)return fail();
   let source=url;
   if(useLocal()){
    const cache=await caches.open('df-art-1'),res=await cache.match(url);
    if(!res)return next();
    source=URL.createObjectURL(await res.blob())
   }
   const release=()=>{if(source!==url)URL.revokeObjectURL(source)};
   if(!current()){release();return}
   img.onload=()=>{
    release();if(!current())return;
    img.className=url===art.normal?'cardCrop':'';
    host.replaceChildren(img);status(art.credit?'Art by '+art.credit+' · Scryfall':'Artwork from Scryfall')
   };
   img.onerror=()=>{release();next().catch(fail)};img.src=source
  };
  await next()
 }catch{fail()}
}
function drawSeatArt(previous=[]){
 const layers=main.querySelectorAll('.seat .artLayer');
 layers.forEach((layer,i)=>{
  const old=previous[i],p=pod.seats[i];
  if(old?.firstElementChild&&old.paintName===artName(p)){
   stylePortrait(old,p);layer.replaceWith(old)
  }else paintPortrait(layer,p)
 })
}
function portraitControls(p,i){
 const seat=main.querySelectorAll('.seat')[i],ratio=seat.clientWidth/seat.clientHeight;
 const narrow=ratio<1.18;
 return `<div class="artEditor ${narrow?'narrowArt':''}" style="--seat:${seatTints[i]};--previewRatio:${Math.min(3,Math.max(.56,ratio))}">
 <div class="artPreview"><div class="artLayer" id="artPreview" aria-hidden="true"></div><span class="previewName ell" id="previewName"></span><strong>${p.life}</strong></div>
 <div class="artSettings"><label>Player background<select id="artKind" name="background">${optList([['commander','Commander art'],['partner','Partner art'],['color','Player color']],seatArtMode(p))}</select></label>
 <label class="artSlider">Brightness<input name="brightness" type="range" min="25" max="90" value="${artAmount(p)}"></label>
 <label class="artSlider">Framing<input type="range" name="frame" min="0" max="100" value="${artFrame(p)}"></label></div>
 <small id="artNote" role="status"></small></div>`
}
function wirePortrait(){
 const fields=$('form').elements,box=$('artPreview'),note=$('artNote'),choices=$('commanderNames');
 let timer=0,suggestion=0;
 function preview(){
  clearTimeout(timer);
  const p={cmd:fields.cmd.value,partner:fields.partner.value,background:fields.background.value,brightness:+fields.brightness.value,frame:+fields.frame.value};
  fields.background.options[1].disabled=!p.partner.trim();
  for(const range of [fields.brightness,fields.frame])range.closest('label').hidden=p.background==='color';
  $('previewName').textContent=artName(p)||fields.name.value;
  paintPortrait(box,p,note)
 }
 function suggest(input){
  clearTimeout(timer);const id=++suggestion,term=input.value.trim();
  choices.replaceChildren();
  timer=setTimeout(async()=>{
   if(!box.isConnected||id!==suggestion)return;
   if(term.length<3||fields.background.value==='color')return preview();
   const names=(await requestCard('autocomplete?q='+encodeURIComponent(term)).catch(()=>null))?.data||[];
   if(!box.isConnected||id!==suggestion||term!==input.value.trim())return;
   choices.replaceChildren(...names.slice(0,12).map(n=>new Option(n,n)));
   if(!names.length||names.some(n=>nameKey(n)===nameKey(term)))preview()
  },450)
 }
 for(const input of [fields.cmd,fields.partner]){
  input.oninput=()=>{fields.background.options[1].disabled=!fields.partner.value.trim();if(!fields.partner.value.trim()&&fields.background.value==='partner')fields.background.value='commander';suggest(input)};
  input.onchange=preview
 }
 fields.background.onchange=preview;
 fields.frame.oninput=()=>box.style.setProperty('--artFrame',fields.frame.value+'%');
 fields.brightness.oninput=()=>box.style.setProperty('--artStrength',fields.brightness.value/100);
 preview();return preview
}
function chooseSeatDeck(i){
 const seat=pod.seats[i],list=[...db.decks,...db.theories],sel=$('seatDeck'+i);
 const cmd=sel.value==='keep'?seat?.cmd:list[Number(sel.value)]?.cmd;
 return sel.value==='blank'?'':cmd||''
}
function setupDeckList(i){
 const current=pod.seats[i];
 return `<select id="seatDeck${i}" aria-label="Deck for player ${i+1}">${optList([...(current?.cmd?[['keep',current.cmd]]:[]),['blank','No commander'],...[...db.decks,...db.theories].map((d,j)=>[String(j),d.n+(d.items?' · Theory':'')])],current?.cmd?'keep':'blank')}</select>`
}

function saveTableArt(){
 return downloadTask(async progress=>{
  const names=[...new Set(pod.seats.map(artName).filter(Boolean))];
  const cache=await caches.open('df-art-1');let saved=0;
  for(const name of names){
   if(cancelSave)break;
   progress('Saving artwork for '+name+'…');
   try{
    const art=await resolvePortrait(name);
    if(!art)continue;
    for(const url of [art.src,art.normal].filter(Boolean)){
     try{
      if(!await cache.match(url)){
       const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
       if(!res.ok||!res.headers.get('content-type')?.startsWith('image/'))continue;
       await cache.put(url,res)
      }
      saved++;break
     }catch{}
    }
   }catch{}
  }
  const keys=await cache.keys();
  for(const k of keys.slice(0,Math.max(0,keys.length-120)))await cache.delete(k);
  return 'Saved '+saved+' of '+names.length+' player backgrounds.'+(saved<names.length?' Check the names and retry online.':'')
 })
}
