'use strict';
// English cards, covering both "R 0123 / ABC • EN" and "123/250 R / ABC • EN".
function printMarks(footer){
 const lines=footer.toUpperCase().split(/\n/).map(s=>s.trim()).filter(Boolean);
 let s='',num='';
 for(const line of lines){
  const code=line.match(/(?:^|[^A-Z0-9])([A-Z0-9]{3,5})[^A-Z0-9]{0,5}EN\b/)||line.match(/^([A-Z][A-Z0-9]{2,4})\s*[•★*·]/);
  if(code&&/[A-Z]/.test(code[1]))s=code[1];
  const m=line.match(/(?:^|\s)(?:[CBURMSLPAT]\s*)?([OIL0-9]{2,5}[A-Z]?)(?=\s*\/|\s|$|[★*])/);
  if(!num&&m&&/\d/.test(m[1]))num=m[1].replace(/O/g,'0').replace(/[IL]/g,'1').replace(/^0+(?=\d)/,'').toLowerCase()
 }
 return {s,num}
}
function scanTitle(text){
 return text.replace(/[|{}\[\]()<>©®™].*$/gm,'').replace(/^[^A-Za-zÀ-ž]+/,'').replace(/[^\p{L}\d',’:\- .!]/gu,' ')
  .replace(/\s+/g,' ').trim().replace(/(?:\s+(?:[0-9]{1,2}|[WUBRGOQ])\b)+$/,'').trim().slice(0,100)
}
function scanCopy(data,loc,f){
 const image=(data.image_uris||data.card_faces?.[0]?.image_uris)?.normal;
 const price=data.prices?.[{Regular:'usd',Foil:'usd_foil',Etched:'usd_etched'}[f]];
 return {...newCopy(data.name,loc,loc===binder?[]:[loc],data.set.toUpperCase(),data.collector_number,f),
 image:image?.startsWith('https://cards.scryfall.io/')?image:null,price:price??null,date:data.savedDate||Date.now(),type:readType(data)}
}
const openScan=(()=>{
 const finishes={nonfoil:'Regular',foil:'Foil',etched:'Etched'};
 let script;
 function loadScript(){
  if(!script)script=new Promise((ok,fail)=>{
   const js=document.createElement('script');js.src='ocr/tesseract.min.js';js.onload=ok;js.onerror=()=>{script=null;fail(Error('OCR'))};document.head.append(js)
  });
  return script
 }
 function timed(job,ms){
  let t;return Promise.race([job,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('Timeout')),ms)})]).finally(()=>clearTimeout(t))
 }
 function canvas(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el
 }
 // Enlarge the two print zones, then normalize contrast and invert white-on-black lettering.
 function crop(source,x,y,w,h,width,dark){
  const dest=canvas(width,Math.round(width*h*1.4/w)),ctx=dest.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,source.width*x,source.height*y,source.width*w,source.height*h,0,0,dest.width,dest.height);
  const pixels=ctx.getImageData(0,0,dest.width,dest.height),p=pixels.data,hist=new Uint32Array(256);
  for(let i=0;i<p.length;i+=4){
   p[i]=.3*p[i]+.59*p[i+1]+.11*p[i+2];hist[p[i]]++
  }
  let lo=0,hi=255,sum=0;
  while(lo<255&&(sum+=hist[lo])<p.length*.005)lo++;
  sum=0;while(hi>0&&(sum+=hist[hi])<p.length*.005)hi--;
  for(let i=0;i<p.length;i+=4){
   const v=(p[i]-lo)*300/Math.max(hi-lo,32)-22;
   p[i]=p[i+1]=p[i+2]=dark?255-v:v
  }
  ctx.putImageData(pixels,0,0);return dest
 }
 function begin(){
  const d=deck(active);
  let loc=d?.id||binder,stream,engine,serial=0,closed=false,total=0,last=null,photo=null,live=false;
  const feedback=scanFeedback(),batch=scanBatch('deckforge.queue.v1.'+mode),queue=batch.list;
  let screenLock,standTimer;
  const video=document.createElement('video');
  video.muted=true;video.autoplay=true;video.playsInline=true;
  const valid=t=>!closed&&dialog.open&&t===serial&&host.isConnected;
  modal('Scan cards','<section id="scanUI" class="stack tight"></section>');
  dialog.classList.add('scanner');
  const host=$('scanUI');
  const click=(id,cb)=>{$(id).onclick=cb};
  const button=(id,label,kind='ghost')=>'<button id="'+id+'" type="button" class="'+kind+'">'+label+'</button>';
  function stop(){
   clearTimeout(standTimer);if(screenLock){screenLock.release().catch(()=>{});screenLock=null}
   if(stream)for(const track of stream.getTracks())track.stop();
   stream=null;video.srcObject=null;live=false
  }
  function release(){
   if(engine)engine.then(w=>w.terminate()).catch(()=>{});engine=null
  }
  function shutdown(){
   if(closed)return;
   closed=true;serial++;stop();feedback.close();release();photo=null;dialog.classList.remove('scanner');
   document.removeEventListener('visibilitychange',hidden);dialog.removeEventListener('close',shutdown)
  }
  function hidden(){
   if(document.hidden&&stream){
    stop();if($('liveScan'))start('Camera paused. Tap Start camera to resume.')
   }
  }
  dialog.addEventListener('close',shutdown);document.addEventListener('visibilitychange',hidden);
  function screen(html){
   serial++;$('error').textContent='';host.innerHTML=html;dialog.scrollTop=0;
   return serial
  }
  function personal(){
   persist();if(!storageOK)return err('Cannot switch while browser storage is unavailable.');
   shutdown();mode='mine';loadDB();resetOrg();persist();study=null;tab='collection';active='';query='';filter='all';checks.clear();render();begin()
  }
  function start(note=''){
   photo=null;
   const launched=live&&stream?.active;
   if(!launched)stop();
   screen((queue.length?button('openQueue',icon('history')+'Review queue · '+queue.length,'ghost resumeScans'):'')+(last?'<div class="scanSaved"><span><strong>'+total+' added</strong> · '+esc(last.name)+' ×'+last.ids.length+'<small>Saved to '+nameOf(last.loc)+'</small></span>'+button('undoScan','Undo','gold')+'</div>':'')+
    (mode==='sample'?'<div class="scanSample">Sample data '+button('personalScan','Use my cards','gold')+'</div>':'')+
    (note?'<p role="status" class="hint warn">'+esc(note)+'</p>':'')+
    (!launched?'<div class="viewtabs scanModes">'+button('manualMode','Single card','selected')+button('standMode','Hands-free','')+'</div>':'')+
    (launched?'<div class="scanFrame" id="liveScan"></div><p class="scanHelp">Fill the frame with one upright card. Keep all four edges visible.</p>'+button('captureScan',icon('camera')+'Read card','primary'):
    '<div class="scanIntro"><div class="scanDrawing">'+icon('camera',38)+'</div><h3>One card at a time</h3><p>Use an upright English card in even light. Keep the name and bottom left corner in focus.</p></div>'+button('startScan',icon('camera')+'Start camera','primary'))+
    feedback.controls()+
    '<div class="split">'+button('loadScan',icon('photo')+'Choose photo')+button('typeScan','Type details')+'</div>'+
    '<input type="file" hidden id="scanFile" accept="image/*">'+
    (note?button('nativeScan','Take a photo instead')+'<input type="file" hidden id="nativeFile" accept="image/*" capture="environment">':'')+
    '<small class="scanHelp">Photos stay on this device. Only card identifiers go to Scryfall. You confirm each addition.</small>');
   feedback.bind();
   if(queue.length)click('openQueue',()=>batchReview());
   if(launched){
    $('liveScan').append(video);video.play().catch(()=>{});
    click('captureScan',()=>{
     feedback.unlock();if(!video.videoWidth)return err('Waiting for the camera to focus.');
     const w=video.videoWidth,h=video.videoHeight,scale=Math.min(1,2400/Math.max(w,h));
     photo=canvas(Math.round(w*scale),Math.round(h*scale));photo.getContext('2d').drawImage(video,0,0,photo.width,photo.height);video.pause();
     frame(true)
    })
   }else{
    let auto=false;
    const toggle=on=>{
     auto=on;
     $('manualMode').classList.toggle('selected',!on);$('standMode').classList.toggle('selected',on);
     $('manualMode').setAttribute('aria-pressed',String(!on));$('standMode').setAttribute('aria-pressed',String(on));
     host.querySelector('.scanIntro h3').textContent=on?'Hands-free scanning':'One card at a time';
     host.querySelector('.scanIntro p').textContent=on?'Use a stand over a plain mat. Slide in a card, wait for confirmation, then clear the frame. Review the queue before saving.':'Keep the name and lower left corner in focus. Use even light and avoid glare.';
     $('startScan').innerHTML=icon('camera')+(on?'Start hands-free':'Start camera');
     $('loadScan').parentElement.hidden=on;try{localStorage.setItem('deckforge.scanMethod',on?'stand':'single')}catch{}
    };
    let standMode=false;try{standMode=localStorage.getItem('deckforge.scanMethod')==='stand'}catch{}toggle(standMode&&!note);
    click('manualMode',()=>toggle(false));click('standMode',()=>toggle(true));
    click('startScan',()=>camera(auto))
   }
   if(last)click('undoScan',undo);
   if(mode==='sample')click('personalScan',personal);
   click('loadScan',()=>$('scanFile').click());
   $('scanFile').onchange=e=>loadPhoto(e.target.files[0]);
   if(note){click('nativeScan',()=>$('nativeFile').click());$('nativeFile').onchange=e=>loadPhoto(e.target.files[0])}
   click('typeScan',()=>{stop();correct({})})
  }
  async function camera(auto=false){
   feedback.unlock();
   if(!navigator.mediaDevices?.getUserMedia)return start('Live camera is unavailable here. Use a photo or type the details.');
   const t=screen('<p role="status">Opening the back camera…</p>'+button('cancelScan','Cancel'));
   click('cancelScan',()=>start());
   try{
    const src=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1920}}});
    if(!valid(t)||document.hidden){src.getTracks().forEach(k=>k.stop());if(valid(t))start('Camera paused.');return}
    stream=src;video.srcObject=src;live=true;if(auto)stand();else start();
    const track=src.getVideoTracks()[0];
    track.onended=()=>{if(stream===src&&$('liveScan')){stop();start('Camera disconnected. Try a photo or restart the camera.')}};
    if(track.getCapabilities?.().focusMode?.includes('continuous'))track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})
   }catch(e){
    if(valid(t))start(e.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in your browser or choose a photo.':'Camera unavailable. Close other camera apps or try a photo.')
   }
  }
  async function loadPhoto(file){
   if(!file)return;
   stop();const t=screen('<p role="status">Opening photo…</p>');
   const url=URL.createObjectURL(file);
   try{
    const img=new Image();img.src=url;await img.decode();if(!valid(t))return;
    const scale=Math.min(1,2600/Math.max(img.naturalWidth,img.naturalHeight));
    photo=canvas(Math.round(img.naturalWidth*scale),Math.round(img.naturalHeight*scale));
    photo.getContext('2d').drawImage(img,0,0,photo.width,photo.height);frame(false)
   }catch{if(valid(t))start('This photo could not be opened. Try a JPEG or PNG.')}
   finally{URL.revokeObjectURL(url)}
  }
  function frame(auto){
   screen('<p class="scanHelp">Drag to center the card. Match its edges to the gold corners.</p><div class="scanFrame" id="photoFrame"></div><div class="row"><label class="scaleScan">Zoom<input id="photoZoom" type="range" min="0.65" max="4" step=".01" value="1"></label>'+button('turnScan','Rotate')+'</div>'+button('readScan',icon('search')+'Read card','primary')+button('resetScan','Start over'));
   const target=canvas(1000,1400),ctx=target.getContext('2d');
   $('photoFrame').append(target);
   let x=0,y=0,z=1,drag;
   function paint(){
    const scale=z*Math.max(1000/photo.width,1400/photo.height),w=photo.width*scale,h=photo.height*scale;
    ctx.fillStyle='#181818';ctx.fillRect(0,0,1000,1400);ctx.drawImage(photo,(1000-w)/2+x,(1400-h)/2+y,w,h)
   }
   $('photoZoom').oninput=e=>{const next=Number(e.target.value);x*=next/z;y*=next/z;z=next;paint()};
   target.onpointerdown=e=>{target.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y]};
   target.onpointermove=e=>{if(drag){x=drag[2]+(e.clientX-drag[0])*1000/target.clientWidth;y=drag[3]+(e.clientY-drag[1])*1400/target.clientHeight;paint()}};
   target.onlostpointercapture=()=>{drag=null};
   click('turnScan',()=>{const rot=canvas(photo.height,photo.width),c=rot.getContext('2d');c.translate(rot.width,0);c.rotate(Math.PI/2);c.drawImage(photo,0,0);photo=rot;frame(false)});
   click('readScan',()=>{feedback.unlock();identify(target)});click('resetScan',()=>start());paint();
   if(auto)identify(target)
  }
  function waiting(message){
   const t=screen('<div class="scanIntro"><div class="scanDrawing working">'+icon('camera',38)+'</div><p id="scanWait" role="status">'+message+'</p></div>'+button('cancelScan','Cancel'));
   click('cancelScan',()=>{release();start()});return t
  }
  async function readFrame(target,t,progress){
   try{
    await timed(loadScript(),18000);if(!valid(t))return;
    const base=new URL('ocr/',document.baseURI).href;
    engine??=Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,gzip:false,workerBlobURL:false,errorHandler:()=>{}});
    const worker=await timed(engine,35000);
    if(!valid(t))return;
    const recognize=async (img,psm)=>{
     await worker.setParameters({tessedit_pageseg_mode:psm,user_defined_dpi:'300'});
     return (await worker.recognize(img)).data.text
    };
    progress('Reading set and collector number…');
    const foot=await timed(recognize(crop(target,.027,.915,.255,.077,590,true),'6'),15000);
    if(!valid(t))return;
    const marks=printMarks(foot);
    progress('Reading the name…');
    const title=await timed(recognize(crop(target,.058,.041,.83,.065,1162,false),'7'),15000);
    if(!valid(t))return;
    const n=scanTitle(title);
    return {...marks,n}
   }catch{if(valid(t))release();throw Error('reader')}
  }
  async function identify(target){
   const t=waiting(engine?'Reading card…':'Preparing the text reader on this device…');
   try{
    const ref=await readFrame(target,t,detail=>{$('scanWait').textContent=detail});
    if(!valid(t))return;
    if(!(ref.s&&ref.num)&&ref.n.length<2){
     feedback.signal(false);return correct(ref,'No clear match. Reframe the card or fill in a name or printing.')
    }
    lookup(ref,true)
   }catch{
    if(valid(t)){feedback.signal(false);correct({},'The text reader could not start or finish. Retry the photo or enter the details below.')}
   }
  }
  function correct(ref,note=''){
   screen((note?'<p role="status" class="hint warn">'+esc(note)+'</p>':'')+
    '<div class="split"><label>Set code<input id="scanSet" maxlength="8" autocapitalize="characters" placeholder="CMM" value="'+esc(ref.s)+'"></label><label>Collector number<input id="scanNum" maxlength="16" placeholder="410" value="'+esc(ref.num)+'"></label></div>'+
    button('byPrint','Find this printing','primary')+'<label>Or use the name<input id="scanName" maxlength="140" placeholder="Sol Ring" value="'+esc(ref.n)+'"></label>'+button('byName','Search by name')+
    (photo?button('reframe','Adjust photo'):'')+button('resetScan',live?'Back to camera':'Start over','gold'));
   click('byPrint',()=>{
    const s=$('scanSet').value.trim().toUpperCase(),num=$('scanNum').value.trim();
    if(!/^[A-Z0-9]{2,8}$/.test(s)||!num)return err('Enter both a set code and collector number.');
    lookup({s,num,n:''})
   });
   click('byName',()=>{
    const n=$('scanName').value.trim();if(n.length<2)return err('Type a card name.');lookup({n})
   });
   for(const id of ['scanName','scanSet','scanNum'])$(id).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$(id==='scanName'?'byName':'byPrint').click()}};
   if(photo)click('reframe',()=>frame(false));
   click('resetScan',()=>start())
  }
  async function matchPrint(ref,ocr,t){
    let found=null,exact=false,fuzzy=false;
    if(ref.s&&ref.num){
     found=await readPrint(ref);exact=!!found;
     if(!valid(t))return
    }
    if(!found&&ref.n?.length>=2){
     found=await readPrint({n:ref.n});
     if(!valid(t))return;
     if(!found){
      const result=await requestCard('named?fuzzy='+encodeURIComponent(ref.n));
      if(!valid(t))return;
      if(result?.lang==='en'){found=result;fuzzy=true;rememberPrint(result)}
     }
    }
    if(!found?.name||found.lang!=='en'||found.digital)return null;
    const mismatch=ocr&&exact&&ref.n?.length>2&&!nameKey(ref.n).includes(nameKey(found.name))&&!nameKey(found.name).includes(nameKey(ref.n));
    return {found,warn:!exact||mismatch,note:mismatch?'The name and printing read differently. Check both before adding.':exact?'Matched by set and collector number.':fuzzy?'Possible name match. Check the artwork and printing.':'Name match only. Verify the set and collector number.'}
  }
  async function lookup(ref,ocr=false){
   const t=waiting('Finding the English printing on Scryfall…');
   try{
    const match=await matchPrint(ref,ocr,t);
    if(!valid(t))return;
    if(ocr)feedback.signal(!!match);
    if(!match)return correct(ref,useLocal()?'No saved match. Keep these details or try again online.':'No matching English paper card. Check the details or try a clearer photo.');
    review(match.found,ref,match.note,match.warn)
   }catch{if(valid(t)){if(ocr)feedback.signal(false);correct(ref,'Scryfall could not be reached. Check your connection and try again.')}}
  }
  async function prints(data,ref,page=1,onPick){
   const t=waiting('Finding other printings…');
   try{
    const result=await requestCard('search?unique=prints&order=released&dir=desc&page='+page+'&q='+encodeURIComponent('oracleid:'+data.oracle_id+' lang:en game:paper'));
    if(!valid(t))return;
    const items=result?.data||[];
    if(!items.length)throw Error();
    screen('<h3 class="long">'+esc(data.name)+'</h3>'+button('cancelPrints','Back to match')+'<div id="printList"></div>'+(result.has_more?button('morePrints','Older printings'):''));
    click('cancelPrints',()=>onPick?onPick():review(data,ref,'Verify the selected printing.',true));
    for(const item of items){
     const row=document.createElement('button');row.type='button';row.className='scanPrint';
     row.innerHTML=thumb(scanCopy(item,binder,'Regular'))+'<span>'+esc(item.set_name)+'<small>'+esc(item.set.toUpperCase())+' #'+esc(item.collector_number)+'</small></span>'+icon('chev');
     row.onclick=()=>{rememberPrint(item);if(onPick)return onPick(item);review(item,ref,'Printing selected.',false)};
     $('printList').append(row)
    }
    if(result.has_more)click('morePrints',()=>prints(data,ref,page+1,onPick))
   }catch{if(valid(t))onPick?onPick(null,'Could not load alternate printings.'):review(data,ref,'Could not load other printings. Enter a set and number with Edit details.',true)}
  }
  function review(data,ref,note,warn){
   const options=(data.finishes||[]).map(k=>finishes[k]).filter(Boolean);
   if(!options.length)options.push('Regular');
   const copy=scanCopy(data,loc,options[0]),owned=db.cards.filter(c=>nameKey(c.n)===nameKey(copy.n));
   const already=owned.filter(c=>collectorKey(c.s,c.num)===collectorKey(copy.s,copy.num)).length;
   const t=screen('<div class="scanMatch">'+(copy.image?'<img onerror="this.remove()" src="'+esc(copy.image)+'" alt="'+esc(copy.n)+'">':'')+
    '<section><small class="gold">Review printing</small><h3 class="long">'+esc(copy.n)+'</h3><p>'+esc(data.set_name)+'</p><strong>'+esc(copy.s)+' #'+esc(copy.num)+'</strong><small>'+owned.length+' owned · '+already+' this printing</small></section></div>'+
    '<p role="status" class="'+(warn?'hint warn':'scanHelp')+'">'+esc(note)+'</p>'+
    '<div class="split">'+button('editScan','Edit details')+button('otherPrint','Other printings')+'</div>'+
    '<div class="split"><label>Finish<select id="scanFinish">'+options.map(f=>'<option>'+f+'</option>').join('')+'</select></label><label>Copies<input id="scanQty" type="number" inputmode="numeric" min="1" max="100" value="1" required></label></div>'+
    '<label>Add to'+(mode==='sample'?' · Sample data':' · My cards')+'<select id="scanLoc"><option value="binder">Storage (home)</option>'+db.decks.map(o=>'<option value="'+o.id+'" '+(o.id===loc?'selected':'')+'>'+esc(o.n)+'</option>').join('')+'</select></label>'+
    storageFields()+'<small id="scanPrice"></small><div class="scanConfirm">'+button('resetScan','Skip')+button('saveScan',icon('plus')+'Add &amp; next','primary')+'</div>');
   function price(){
    const v=scanCopy(data,loc,$('scanFinish').value).price;
    $('scanPrice').textContent=v==null?'No price for this finish':(data.savedDate?'Saved estimate · ':'Scryfall estimate · ')+money(v)+' each'
   }
   $('scanFinish').onchange=price;price();
   $('scanLoc').onchange=e=>{loc=e.target.value};
   click('resetScan',()=>start());click('editScan',()=>correct({n:ref.n||copy.n,s:ref.s||copy.s,num:ref.num||copy.num}));
   click('otherPrint',()=>prints(data,ref));
   click('saveScan',()=>{
    if(!valid(t)||!$('form').reportValidity())return;
    const qty=Number($('scanQty').value);
    if(!Number.isInteger(qty)||qty<1||qty>100)return err('Choose 1 to 100 copies.');
    const batch=Array.from({length:qty},()=>scanCopy(data,loc,$('scanFinish').value));
    applyStorage(batch,new FormData($('form')));if(!commit([...db.cards,...batch]))return;
    last={ids:batch.map(c=>c.id),name:copy.n,loc};total+=qty;start()
   })
  }
  function batchReview(message=''){
   stop();
   if(!queue.length)return start();
   const seen=new Map();
   for(const item of queue){const k=collectorKey(item.data.set,item.data.collector_number);seen.set(k,(seen.get(k)||0)+1)}
   const t=screen('<div class="spread"><h3>Review scans</h3>'+button('batchMore','Scan more','gold')+'</div>'+
    (message?'<p class="hint warn">'+esc(message)+'</p>':'')+
    '<label>Add batch to · '+(mode==='sample'?'Sample data':'My cards')+'<select id="batchLoc"><option value="binder">Storage (home)</option>'+db.decks.map(o=>'<option value="'+o.id+'" '+(o.id===loc?'selected':'')+'>'+esc(o.n)+'</option>').join('')+'</select></label>'+
    storageFields()+'<small>Check artwork, finish and copies. Each scan adds a separate physical card.</small><div id="batchList"></div>'+
    '<div class="scanConfirm">'+button('batchBack','Back')+button('batchSave','Add batch','primary')+'</div><small id="batchNote" role="status"></small>');
   const refresh=()=>{
    const pending=queue.filter(q=>q.warn).length;
    const count=queue.reduce((sum,q)=>sum+q.qty,0);
    $('batchSave').disabled=!!pending;
    $('batchSave').textContent='Add '+plural(count,'card');
    $('batchNote').textContent=pending?'Check '+plural(pending,'uncertain match').replace('matchs','matches')+' before adding.':''
   };
   $('batchLoc').onchange=e=>{loc=e.target.value};
   click('batchBack',()=>start());click('batchMore',()=>camera(true));
   for(const [i,item] of queue.entries()){
    const data=item.data,copy=scanCopy(data,loc,item.f),print=collectorKey(copy.s,copy.num);
    const repeat=seen.get(print),owned=db.cards.filter(c=>c.s&&collectorKey(c.s,c.num)===print).length;
    const el=document.createElement('article');el.className='batchRow';
    el.innerHTML=(copy.image?'<img loading="lazy" onerror="this.style.visibility=\'hidden\'" alt="" src="'+esc(copy.image)+'">':'<span></span>')+
     '<section><strong class="long">'+esc(copy.n)+'</strong><small>'+esc(copy.s)+' #'+esc(copy.num)+' · '+esc(data.set_name)+'</small>'+
     ((repeat>1||owned)?'<small class="batchDuplicate">'+[owned?owned+' owned':'',repeat>1?repeat+' scans of this printing':''].filter(Boolean).join(' · ')+'</small>':'')+
     '<div class="batchFields"><select aria-label="Finish for card '+(i+1)+'">'+batchFinishes(data).map(f=>'<option '+(item.f===f?'selected':'')+'>'+f+'</option>').join('')+'</select>'+
     '<input aria-label="Copies for card '+(i+1)+'" type="number" inputmode="numeric" min="1" max="100" required value="'+item.qty+'"></div>'+
     '<div class="spread"><button type="button" class="gold versions">Printings</button><button type="button" class="removeScan">Remove</button></div>'+
     (item.warn?'<label class="verifyScan"><input type="checkbox"> Verify this printing</label>':'')+'</section>';
    el.querySelector('select').onchange=e=>{item.f=e.target.value;saveQueue()};
    el.querySelector('input[type=number]').oninput=e=>{
     if(e.target.checkValidity()){item.qty=Number(e.target.value);saveQueue();refresh()}
    };
    el.querySelector('.removeScan').onclick=()=>{queue.splice(i,1);saveQueue();batchReview()};
    el.querySelector('.versions').onclick=()=>prints(data,{},1,(chosen,error)=>{
     if(chosen){queue[i]={...batchItem(chosen,false),qty:item.qty};saveQueue()}
     batchReview(error)
    });
    const check=el.querySelector('.verifyScan input');
    if(check)check.onchange=()=>{item.warn=!check.checked;saveQueue();refresh()};
    $('batchList').append(el)
   }
   refresh();
   click('batchSave',()=>{
    if(!valid(t)||!queue.length||queue.some(q=>q.warn)||!$('form').reportValidity())return;
    if(!batch.current())return err('The queue changed in another tab. Reopen the scanner before saving.');
    const copies=queue.flatMap(q=>Array.from({length:q.qty},()=>scanCopy(q.data,loc,q.f)));
    applyStorage(copies,new FormData($('form')));if(!commit([...db.cards,...copies]))return;
    last={ids:copies.map(c=>c.id),name:'Scan batch',loc};total+=copies.length;
    queue.length=0;saveQueue();start()
   })
  }
  function saveQueue(){
   if(!batch.save())err(batch.current()?'Queue changes were not saved. Review and add these scans before closing.':'This queue changed in another tab. Reopen the scanner to load the latest queue.')
  }
  function stand(){
   const t=screen('<div class="spread standHead"><strong id="standCount">'+queue.length+' queued</strong><span>'+(mode==='sample'?'Sample data':'My cards')+'</span>'+button('undoQueued','Undo last','gold')+'</div>'+
    '<div class="scanFrame standFrame" id="liveScan"></div>'+
    '<div id="standStatus" role="status"><strong id="standLabel">Set up your stand</strong><small id="standHint">Aim at a plain, empty mat. Keep the phone still.</small></div>'+
    button('armScan','Set empty frame &amp; begin','primary')+
    '<div class="split">'+button('standStop','Stop')+button('reviewNow','Review queue')+'</div>'+
    feedback.controls()+'<small class="scanHelp">One beep means queued. Two low beeps mean retry. Clear the frame briefly between cards, even for identical copies.</small>');
   const frameEl=$('liveScan');
   frameEl.append(video);video.play().catch(()=>{});
   feedback.bind();
   function queueState(){
    $('standCount').textContent=queue.length+' queued';
    $('undoQueued').disabled=$('reviewNow').disabled=!queue.length
   }
   queueState();
   click('undoQueued',()=>{if(!queue.length)return;const item=queue.pop();saveQueue();queueState();toast('Removed '+item.data.name+' from queue')});
   const preview=canvas(40,56),ctx=preview.getContext('2d',{willReadFrequently:true});
   const target=canvas(1000,1400);
   function draw(out){
    const w=video.videoWidth,h=video.videoHeight,scale=Math.max(out.width/w,out.height/h);
    out.getContext('2d').drawImage(video,(out.width-w*scale)/2,(out.height-h*scale)/2,w*scale,h*scale)
   }
   function sampleFrame(){
    draw(preview);
    const pixels=ctx.getImageData(0,0,40,56).data,gray=new Uint8Array(40*56);
    for(let j=0;j<gray.length;j++)gray[j]=(pixels[4*j]+2*pixels[4*j+1]+pixels[4*j+2])/4;
    return gray
   }
   function status(label,hint,state=''){
    if(!valid(t))return;
    if($('standLabel').textContent!==label)$('standLabel').textContent=label;
    if($('standHint').textContent!==hint)$('standHint').textContent=hint;
    frameEl.dataset.state=state
   }
   let gate;
   const running=()=>valid(t)&&live&&stream?.active&&!document.hidden;
   async function detect(){
    if(!running())return;
    try{
     if(video.readyState<2)return;
     const phase=gate.next(sampleFrame(),performance.now());
     if(phase==='ready')status('Ready for a card','Fill the frame with one upright English card.','ready');
     if(phase==='steady')status('Hold still','Keep the corners aligned until you hear the signal.');
     if(phase!=='capture')return;
     draw(target);status('Reading…','Keep this card in place.');
     let result=null,retry=useLocal()?'No saved match. Clear the frame and set this card aside.':'Clear the frame and try again in even light.';
     try{
      const ref=await readFrame(target,t,detail=>status('Reading…',detail));
      if(!running())return;
      if(ref.s&&ref.num||ref.n.length>=3){
       status('Checking printing…','Keep this card in place.');
       result=await matchPrint(ref,true,t)
      }
     }catch(e){
      if(!running())return;
      retry=e.message==='reader'?'Reader unavailable. Stop and restart the camera.':'Check your connection, then clear the frame and retry.'
     }
     if(!running())return;
     if(result){
      queue.push(batchItem(result.found,result.warn));saveQueue();
      queueState();
      status('Queued · '+result.found.name,'Remove the card.'+(result.warn?' Check this printing in review.':''),'success');
      feedback.signal(true)
     }else{
      status('No match',retry,'retry');feedback.signal(false)
     }
    }catch{
     if(running()){stop();start('Could not read the camera frame. Restart the camera or choose a photo.')}
    }finally{if(running())standTimer=setTimeout(detect,100)}
   }
   click('armScan',()=>{
    if(video.readyState<2||!video.videoWidth)return status('Waiting for camera','Tap again when the video appears.');
    feedback.unlock();gate=new CardGate(sampleFrame());
    $('armScan').hidden=true;$('reviewNow').className='primary';
    if(navigator.wakeLock)navigator.wakeLock.request('screen').then(lock=>{if(running())screenLock=lock;else lock.release().catch(()=>{})}).catch(()=>{});
    detect()
   });
   click('reviewNow',()=>batchReview());
   click('standStop',()=>{stop();start()})
  }
  function commit(next){
   try{
    const updated={...db,cards:next};
    localStorage.setItem('deckforge.mode',mode);localStorage.setItem(key(),JSON.stringify(updated));
    db.cards=next;storageOK=true
   }catch{err('Storage is unavailable or full. Your collection has not changed.');return false}
   query='';filter='all';resetOrg();checks.clear();render();return true
  }
  function undo(){
   if(last&&commit(db.cards.filter(c=>!last.ids.includes(c.id)))){
    total-=last.ids.length;last=null;start()
   }
  }
  start()
 }
 return begin
})();
