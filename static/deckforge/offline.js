'use strict';
const scanFiles=['tesseract.min.js','worker.min.js','eng.traineddata','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'].map(k=>'ocr/'+k);
let localMode=false,archiveOpen,offlineJob='',downloadNote='',cancelSave=false;
try{localMode=sessionStorage.getItem('df.local')==='yes'}catch{}
function useLocal(){return localMode||navigator.onLine===false}
function cardStore(){
 if(!archiveOpen)archiveOpen=new Promise((resolve,reject)=>{
  const req=indexedDB.open('DeckForge-card-index',1);
  req.onupgradeneeded=()=>{
   const store=req.result.createObjectStore('prints',{keyPath:'k'});
   store.createIndex('name','n');store.createIndex('oracle','oracle_id')
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error)
 });
 return archiveOpen
}
function indexed(request){
 return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
}
const keepFields='id oracle_id name lang set set_name collector_number artist rarity flavor_text released_at type_line cmc oracle_text mana_cost colors keywords color_identity power toughness loyalty defense produced_mana card_faces finishes legalities layout prices image_uris scryfall_uri'.split(' ');
function recordFor(card,date){
 const row={k:collectorKey(card.set,card.collector_number),n:nameKey(card.name),savedDate:date};
 for(const k of keepFields)if(card[k]!=null)row[k]=card[k];
 row.legalities={commander:card.legalities?.commander};
 row.image_uris=card.image_uris?{normal:card.image_uris.normal,art_crop:card.image_uris.art_crop}:null;
 return row
}
async function keepPrints(cards,stamp=Date.now()){
 const rows=cards.filter(c=>c?.lang==='en'&&c.name&&c.set&&c.collector_number!=null&&!c.digital&&!c.savedDate);
 if(!rows.length)return 0;
 const conn=await cardStore();
 return new Promise((resolve,reject)=>{
  const tx=conn.transaction('prints','readwrite'),store=tx.objectStore('prints');
  tx.oncomplete=()=>resolve(rows.length);tx.onabort=()=>reject(tx.error);
  for(const c of rows){
   const row=recordFor(c,stamp);
   const prev=store.get(row.k);
   prev.onsuccess=()=>{if(!prev.result||prev.result.savedDate<=stamp)store.put(row)}
  }
 })
}
async function localPrints(refs){
 const conn=await cardStore(),store=conn.transaction('prints').objectStore('prints');
 return addPacked(refs,await Promise.all(refs.map(r=>indexed(r.set&&r.collector_number!=null?store.get(collectorKey(r.set,r.collector_number)):store.index('name').get(nameKey(r.name||''))))))
}
async function localRequest(path,options={}){
 const u=new URL(path,'https://local.invalid/'),p=u.pathname.slice(1),q=u.searchParams;
 if(p==='collection'){
  const refs=JSON.parse(options.body).identifiers,items=await localPrints(refs);
  return {data:items.filter(Boolean),not_found:refs.filter((_,i)=>!items[i]),local:true}
 }
 if(p==='named'){
  const n=q.get('exact')||q.get('fuzzy');
  return (await localPrints([{name:n}]))[0]||null
 }
 if(p==='autocomplete'){
  const n=nameKey(q.get('q')||'');
  const conn=await cardStore(),idx=conn.transaction('prints').objectStore('prints').index('name');
  return new Promise((resolve,reject)=>{
   const names=[],request=idx.openCursor(IDBKeyRange.bound(n,n+'\uffff'),'nextunique');
   request.onsuccess=()=>{const cursor=request.result;if(!cursor||names.length>=20)return resolve(completeNames(n,names));names.push(cursor.value.name);cursor.continue()};
   request.onerror=()=>reject(request.error)
  })
 }
 if(p==='search'){
  const id=q.get('q')?.match(/oracleid:([\w-]+)/)?.[1];
  if(!id)return {data:[]};
  const conn=await cardStore(),idx=conn.transaction('prints').objectStore('prints').index('oracle');
  return {data:await packedVersions(id,await indexed(idx.getAll(id))),has_more:false}
 }
 if(p.endsWith('/rulings'))throw Error('Online rulings unavailable');
 const segments=p.split('/').map(decodeURIComponent);
 if(segments.length===3&&segments[2]==='en')return (await localPrints([{set:segments[0],collector_number:segments[1]}]))[0]||null;
 throw Error('No saved card')
}
function setLocal(on){
 localMode=on;
 try{sessionStorage.setItem('df.local',on?'yes':'no')}catch{}
 updateNetworkLabel();if($('catalogDownload'))checkCatalog()
}
function updateNetworkLabel(){
 let el=$('networkNote');
 if(!el){el=document.createElement('button');el.id='networkNote';el.onclick=offlinePanel;main.before(el)}
 if($('catalogDownload'))drawCatalog();
 el.hidden=!useLocal();
 el.textContent=localMode?'Using saved card data · Offline settings':'Offline · Saved card data only'
}
window.addEventListener('online',updateNetworkLabel);window.addEventListener('offline',updateNetworkLabel);
window.addEventListener('DOMContentLoaded',updateNetworkLabel);
function offlinePanel(){
 modal('Offline downloads',`<div class="offlineSummary"><strong id="readyStatus">Checking saved files…</strong><small id="storedCount"></small><small id="deviceSpace"></small></div>
 <p>Prepare this browser while online. Only use a trusted device. Anyone who can open this browser profile offline may see your local decks and saved game.</p>
 ${btn('Save app & scanner','saveAppFiles()','primary downloadBtn')}
 <small>About 14 MB. Includes Play, the deck tools and the scanner’s English text reader. Reopen this same address in this browser.</small>
 <hr>
 <div class="catalogHead"><h3>Scryfall catalog</h3>${btn('Refresh','checkCatalog(true)','gold catalogRefresh')}</div>
 <div id="catalogChoices" role="radiogroup" aria-label="Offline catalog">
  ${catalogTypes.map(t=>`<label class="catalogChoice"><input type="radio" name="edition" value="${t}" ${t===catalogChoice?'checked':''} onchange="catalogChoice=this.value;drawCatalog()"><span><strong>${catalogLabels[t]}</strong>
   <small>${t==='default_cards'?'Recommended for scanning. Matches set codes and collector numbers across printings.':'Smaller download for deckbuilding. One version per card, with limited scan coverage.'}</small>
   <small class="catalogMeta" id="meta_${t}"></small><small class="catalogInstalled" id="done_${t}"></small></span></label>`).join('')}
 </div>
 <small id="catalogNotice" role="status"></small>
 <button class="primary downloadBtn" type="button" id="catalogDownload" disabled onclick="installCatalog()">Download catalog</button>
 <div id="offlineProgress" role="status"></div><progress id="catalogBar" max="100" hidden aria-label="Catalog transfer"></progress>${btn('Stop download','stopDownload()','gold cancelSave')}
 <small>English paper cards only. Includes rules, legality and price snapshots. Artwork is separate. Allow extra storage for indexing and keep DeckForge open.</small>
 <details class="cacheDetails"><summary>Import a file instead</summary>
 <p>Choose JSON, JSON Lines or gzip. This replaces only the last manual catalog.</p>
 ${catalogHistory('manual')?'<small>Manual catalog · '+Number(catalogHistory('manual').count).toLocaleString()+' printings</small>':''}
 <label>Card data<input type="file" accept=".json,.jsonl,.gz,application/json,application/gzip,application/x-gzip,application/x-ndjson" id="offlineBulk" onchange="loadBulk(this.files[0]);this.value=''"></label></details>
 <hr><h3>My lists & backgrounds</h3>
 <p>Save details for your current ${mode==='sample'?'sample':'personal'} collection and decklists. Only names, set codes and numbers are sent to Scryfall.</p>
 ${btn('Save cards from my lists','downloadLists()','ghost downloadBtn')}
 ${pod.seats.some(p=>artName(p))?btn('Save current player backgrounds','saveTableArt()','ghost downloadBtn'):''}
 <label class="check"><input type="checkbox" id="localOnly" ${localMode?'checked':''} onchange="setLocal(this.checked)">Use saved data only for card lookups</label>
 <small>Scans can identify saved printings offline. New lookups, rulings, price updates and uncached images need internet. Browser storage can be cleared or evicted. Export a backup of your collection separately.</small>
 ${btn('Back to settings','settings()','gold')}`);
 syncDownloads();offlineStatus();checkCatalog()
}
function syncDownloads(){
 if(!$('offlineProgress'))return;
 $('offlineProgress').textContent=offlineJob||downloadNote;
 for(const el of dialog.querySelectorAll('.downloadBtn,#offlineBulk,#localOnly'))el.disabled=!!offlineJob;
 dialog.querySelector('.cancelSave').hidden=!offlineJob;drawCatalog()
}
async function offlineStatus(){
 const host=$('readyStatus'),count=$('storedCount');
 if(!host)return;
 const space=$('deviceSpace');
 navigator.storage?.estimate?.().then(({quota,usage})=>{
  if(quota>0&&space)space.textContent=((quota-usage)>1e9?((quota-usage)/1e9).toFixed(1)+' GB':catalogMB(Math.max(0,quota-usage)))+' estimated storage allowance'
 }).catch(()=>{});
 try{const conn=await cardStore(),n=await indexed(conn.transaction('prints').objectStore('prints').count());count.textContent=plural(n,'individual printing')+' cached in this browser.'}
 catch{count.textContent='Card storage unavailable in this browser.'}
 try{
  const reg=await navigator.serviceWorker.getRegistration('./');
  const stored=await caches.keys(),shell=stored.find(k=>k.startsWith('df-shell-'));
  const hasApp=!!(reg?.active&&shell&&await caches.match('index.html',{cacheName:shell}));
  const scanner=stored.includes('df-scanner-1')&&(await Promise.all(scanFiles.map(f=>caches.match(f,{cacheName:'df-scanner-1'})))).every(Boolean);
  host.textContent=hasApp?(scanner?'App and scanner saved':'App saved · scanner not downloaded'):'App not saved for offline use'
 }catch{host.textContent='This browser cannot save the app for offline launch.'}
}
async function downloadTask(task,needsNet=true){
 if(offlineJob)return;
 cancelSave=false;downloadNote='';offlineJob='Preparing…';syncDownloads();
 try{
  if(needsNet&&useLocal())throw Error('Reconnect and turn off saved-only lookups first.');
  downloadNote=await task(note=>{offlineJob=note;syncDownloads()})
 }catch(e){downloadNote=e.name==='QuotaExceededError'?'Storage limit reached. Free up space and retry. Your existing cards are safe.':e.message||'Download unavailable.'}
 finally{offlineJob='';syncDownloads();offlineStatus();if($('orgNote'))showRows()}
}
function saveAppFiles(){
 return downloadTask(async progress=>{
  progress('Saving DeckForge…');
  if(!('serviceWorker' in navigator&&'caches' in window))throw Error('Offline launch is unavailable here. Try opening the site directly in your browser.');
  const reg=await navigator.serviceWorker.register('./cache-worker.js',{scope:'./',updateViaCache:'none'});
  if(reg.active&&!reg.installing)await reg.update();
  const work=reg.installing||reg.waiting;
  if(work)await new Promise((resolve,reject)=>{
   function check(){
    if(work.state==='activated')resolve();
    if(work.state==='redundant')reject(Error('Could not save the app. Check your connection and try again.'))
   }
   work.addEventListener('statechange',check);check()
  });
  if(!reg.active)throw Error('Offline launch has not been enabled by this browser.');
  const cache=await caches.open('df-scanner-1');
  for(const [i,file] of scanFiles.entries()){
   if(cancelSave)return 'Scanner download stopped. Resume with Save app & scanner.';
   progress('Saving scanner file '+(i+1)+' of '+scanFiles.length+'…');
   if(await cache.match(file))continue;
   const res=await fetch(file,{redirect:'error'});
   if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('Could not save '+file+'. Retry while online.');
   await cache.put(file,res)
  }
  return 'Download complete. Save cards from your lists for offline details.'
 })
}
function downloadLists(){
 return downloadTask(async progress=>{
  const refs=new Map();
  for(const c of [...db.cards,...db.theories.flatMap(d=>d.items)]){
   const exact=c.s&&c.num;
   refs.set(exact?collectorKey(c.s,c.num):referenceKey(c.n),exact?{set:c.s.toLowerCase(),collector_number:String(c.num).replace(/^0+(?=\d)/,'')}:{name:c.n.split(' // ')[0]})
  }
  const entries=[...refs.values()];let found=0;
  for(let i=0;i<entries.length;i+=75){
   if(cancelSave)return 'Stopped after saving '+found+' card references.';
   progress('Saving cards · '+i+' of '+entries.length);
   const res=await requestCard('collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:entries.slice(i,i+75)})});
   if(!res?.data||res.local)throw Error('Connection lost. Saved cards are still available.');
   found+=await keepPrints(res.data);
   for(const c of res.data)indexMetrics(c)
  }
  saveMetrics();
  return entries.length?'Saved '+found+' of '+entries.length+' requested references.'+(found<entries.length?' Some cards were unmatched or shared a printing.':''):'No cards in this collection yet.'
 })
}

// Streaming JSON array reader. Strings can contain escaped quotes, braces and newlines.
async function* bulkRecords(chunks){
 let start=false,end=false,depth=0,quote=false,slash=false,piece='';
 for await(const chunk of chunks){
  let left=0;
  for(let i=0;i<chunk.length;i++){
   const c=chunk[i];
   if(!depth){
    if(/\s/.test(c))continue;
    if(!start&&c==='['){start=true;continue}
    if(start&&!end&&c===',')continue;
    if(start&&!end&&c===']'){end=true;continue}
    if(!start||end||c!=='{')throw Error('Choose an uncompressed JSON array of Scryfall cards.');
    left=i;depth=1;continue
   }
   if(quote){
    if(slash)slash=false;else if(c==='\\')slash=true;else if(c==='"')quote=false;
   }else if(c==='"')quote=true;
   else if(c==='{')depth++;
   else if(c==='}'&&!--depth){yield JSON.parse(piece+chunk.slice(left,i+1));piece=''}
  }
  if(depth)piece+=chunk.slice(left);
  if(piece.length>2000000)throw Error('Invalid record. Choose a Scryfall Default Cards file.')
 }
 if(depth||!end)throw Error('File incomplete. Download the full JSON and try again.')
}

// Offer only datasets that improve local paper-card lookups. No inventory is uploaded.
const catalogTypes=['default_cards','oracle_cards'];
const allCatalogs=[...catalogTypes,'manual'];
const catalogLabels={default_cards:'Default Cards',oracle_cards:'Oracle Cards'};
let catalogChoice='default_cards',catalogIndex={},catalogTime=0,catalogBusy=false,catalogProblem='',catalogAbort=null,catalogPercent=null;
function catalogManifest(meta){
 const out={};
 for(const item of meta?.data||[]){
  const type=item.type;
  if(!catalogTypes.includes(type))continue;
  const uri=item.jsonl_download_uri||item.download_uri;
  const stamp=Date.parse(item.updated_at);
  const dir=type.replace('_','-');
  if(typeof uri!=='string'||!Number.isFinite(stamp)||stamp<=0)continue;
  if(!new RegExp('^https://data\\.scryfall\\.io/'+dir+'/'+dir+'(?:-[0-9]{8,18})?\\.jsonl?(?:\\.gz)?$').test(uri))continue;
  const size=Number(item.compressed_size||item.size);
  out[type]={type,uri,stamp,size:Number.isSafeInteger(size)&&size>0?size:0}
 }
 return out
}
const catalogDate=n=>new Date(n).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const catalogMB=n=>(n/1e6).toFixed(1)+' MB';
function catalogHistory(type){
 try{
  const saved=JSON.parse(localStorage.getItem('df.catalog.'+type));
  if(saved?.stamp>0&&saved?.count>0&&Number.isFinite(saved.stamp))return saved
 }catch{}
}
function drawCatalog(){
 const button=$('catalogDownload');if(!button)return;
 const busy=catalogBusy||!!offlineJob;
 for(const el of dialog.querySelectorAll('.catalogRefresh,#catalogChoices input'))el.disabled=busy;
 const current=catalogIndex[catalogChoice],local=catalogHistory(catalogChoice);
 const hasUpdate=local&&current&&current.stamp>local.stamp;
 for(const type of catalogTypes){
  const item=catalogIndex[type],saved=catalogHistory(type);
  $('meta_'+type).textContent=item?[(item.size?catalogMB(item.size):''),'Updated '+catalogDate(item.stamp)].filter(Boolean).join(' · '):'';
  $('done_'+type).textContent=saved?'Saved '+catalogDate(saved.stamp)+' · '+saved.count.toLocaleString()+' printings'+(item?(item.stamp>saved.stamp?' · Update available':' · Up to date'):''):''
 }
 const canLoad=current&&!busy&&!useLocal();
 button.disabled=!canLoad;
 button.textContent=(hasUpdate?'Update ':local?'Reinstall ':'Download ')+catalogLabels[catalogChoice]+(current?.size?' · '+catalogMB(current.size):'');
 $('catalogNotice').textContent=catalogBusy?'Checking Scryfall…':useLocal()?'Reconnect and turn off saved-only lookups to download.':catalogProblem||(!current?'Tap Refresh to check Scryfall.':'');
 const bar=$('catalogBar');bar.hidden=!offlineJob||catalogPercent==null;
 if(!bar.hidden)bar.value=catalogPercent;
}
async function checkCatalog(force=false){
 if(offlineJob||catalogBusy||useLocal()||(!force&&Date.now()-catalogTime<900000)){drawCatalog();return}
 catalogBusy=true;catalogProblem='';drawCatalog();
 const signal=new AbortController(),timer=setTimeout(()=>signal.abort(),15000);
 try{
  const response=await fetch('https://api.scryfall.com/bulk-data',{headers:{Accept:'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:signal.signal});
  if(!response.ok)throw Error();
  const entries=catalogManifest(await response.json());
  if(!Object.keys(entries).length)throw Error();
  catalogIndex=entries;catalogTime=Date.now();
  if(!entries[catalogChoice]){
   catalogChoice=Object.keys(entries)[0];
   for(const el of dialog.querySelectorAll?.('#catalogChoices input')||[])el.checked=el.value===catalogChoice
  }
 }catch{catalogProblem='Could not refresh Scryfall. Check your connection or import a file.'}
 finally{clearTimeout(timer);catalogBusy=false;drawCatalog()}
}
function stopDownload(){
 cancelSave=true;catalogAbort?.abort()
}
async function* catalogText(stream,gzip){
 if(gzip){
  if(typeof DecompressionStream==='undefined')throw Error('Update Android System WebView or your browser to read gzip files.');
  stream=stream.pipeThrough(new DecompressionStream('gzip'))
 }
 const reader=stream.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){
   if(cancelSave)return;
   const chunk=await reader.read();if(chunk.done)break;
   yield decoder.decode(chunk.value,{stream:true})
  }
  yield decoder.decode()
 }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
async function* catalogLines(chunks){
 let tail='';
 for await(const chunk of chunks){
  const lines=(tail+chunk).split('\n');tail=lines.pop();
  for(const line of lines)if(line.trim())yield JSON.parse(line);
  if(tail.length>2000000)throw Error('Invalid catalog record.')
 }
 if(tail.trim())yield JSON.parse(tail)
}
async function indexCatalog(chunks,lines,stamp,update,batch){
 let rows=[],count=0;
 const records=lines?catalogLines(chunks):bulkRecords(chunks);
 for await(const c of records){
  if(cancelSave)break;
  if(c?.object!=='card'||c.lang!=='en'||c.digital||!c.games?.includes('paper')||!c.type_line||!c.name||!c.set||!c.collector_number)continue;
  rows.push(c);
  if(rows.length>=400){
   count+=await packRows(batch,rows,stamp);rows=[];update(count)
  }
 }
 if(!cancelSave&&rows.length)count+=await packRows(batch,rows,stamp);
 return count
}
async function storeCatalog(source,progress){
  let bytes=0,count=0,timer,lastReport=0,timedOut=false;
  const {file,item}=source;
  const name=file?file.name:item.uri,stamp=file?Math.min(file.lastModified||Date.now(),Date.now()):item.stamp;
  const title=file?'Importing':catalogLabels[item.type];
  const ctrl=catalogAbort=new AbortController();
  const watch=()=>{clearTimeout(timer);timer=setTimeout(()=>{timedOut=true;ctrl.abort()},60000)};
  function report(n=count){
   count=n;
   if(Date.now()-lastReport<220)return;
   lastReport=Date.now();
   progress(title+' · '+catalogMB(bytes)+' read · '+count.toLocaleString()+' indexed')
  }
  try{
   if(typeof CompressionStream==='undefined'||typeof DecompressionStream==='undefined')throw Error('Update Android System WebView or your browser to install catalogs.');
   let body,size,gzip=/\.gz$/i.test(name),lines=/\.jsonl(?:\.gz)?$/i.test(name);
   if(file){
    const head=new Uint8Array(await file.slice(0,2).arrayBuffer());
    gzip=head[0]===31&&head[1]===139;
    body=file.stream();size=file.size
   }else{
    progress('Connecting to Scryfall…');watch();
    const response=await fetch(item.uri,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:ctrl.signal});
    if(!response.ok||!response.body)throw Error('Download unavailable. Refresh the catalog and try again.');
    body=response.body;
    const encoded=response.headers.get('content-encoding');
    if(encoded==='gzip')gzip=false;
    size=encoded?0:Number(response.headers.get('content-length'))||item.size
   }
   const measured=body.pipeThrough(new TransformStream({transform(data,sink){
    if(!file)watch();
    bytes+=data.byteLength;
    catalogPercent=size?Math.min(99,100*bytes/size):null;
    report();sink.enqueue(data)
   }}),{signal:ctrl.signal});
   const batch=[];
   count=await indexCatalog(catalogText(measured,gzip),lines,stamp,report,batch);
   clearTimeout(timer);
   if(cancelSave)return 'Stopped. Your previous catalog is unchanged.';
   if(size&&bytes!==size)throw Error('Incomplete transfer. Retry to finish indexing.');
   if(!count)throw Error('No English paper cards found. Choose a Scryfall card catalog.');
   progress('Saving '+count.toLocaleString()+' printings…');
   const type=file?'manual':item.type;
   const sizeOnDisk=await commitPack(type,batch,stamp,count,ctrl.signal);
   try{localStorage.setItem('df.catalog.'+type,JSON.stringify({stamp,count,sizeOnDisk}))}catch{}
   return (file?'File imported':title+' ready')+' · '+count.toLocaleString()+' English paper printings processed.'
  }catch(e){
   if(cancelSave)return 'Stopped. Your previous catalog is unchanged.';
   if(timedOut)throw Error('Transfer timed out. Reconnect and try again.');
   if(e.name==='QuotaExceededError')throw e;
   if(e instanceof SyntaxError||e instanceof TypeError||e.name==='DataError')throw Error(file?'Invalid or incomplete card file. Choose a Scryfall JSON or JSONL file.':'Download interrupted or unreadable. Check your connection and retry.');
   throw e
  }finally{
   clearTimeout(timer);ctrl.abort();catalogAbort=null;catalogPercent=null;
   if(typeof printCache!=='undefined')printCache.clear()
  }
}
function installCatalog(){
 const item=catalogIndex[catalogChoice];
 if(!item||catalogBusy)return;
 return downloadTask(progress=>storeCatalog({item},progress))
}
function loadBulk(file){
 if(file)return downloadTask(progress=>storeCatalog({file},progress),false)
}

// Bulk catalogs use independent gzip pages. One transaction replaces only the selected
// catalog after the complete response parses. Existing per-card cache stays untouched.
let packConnection,packLookup,packEpoch=0;
const hotPages=new Map();
function catalogStore(){
 if(!packConnection)packConnection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('DeckForge-catalog-pages',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('pages');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>{packConnection=null;reject(req.error)}
 });
 return packConnection
}
async function packJSON(data){
 const plain=new Blob([JSON.stringify(data)]);
 return new Response(plain.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
}
async function unpackJSON(blob){
 return new Response((blob instanceof Blob?blob:new Blob([blob])).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}
async function packRows(batch,rows,stamp){
 const records=rows.map(c=>recordFor(c,stamp));
 const keys=records.map(r=>[r.k,r.name,r.oracle_id]);
 const [page,idx]=await Promise.all([packJSON(records),packJSON(keys)]);
 batch.push({page,idx});return records.length
}
function invalidatePages(){
 packLookup=null;packEpoch++;hotPages.clear()
}
async function commitDatabase(type,batch,stamp,count,signal){
 const db=await catalogStore();
 const size=batch.reduce((n,x)=>n+x.page.byteLength+x.idx.byteLength,0);
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('pages','readwrite'),store=tx.objectStore('pages');
  function stop(){try{tx.abort()}catch{}}
  tx.oncomplete=()=>{signal.removeEventListener('abort',stop);resolve()};
  tx.onabort=()=>{signal.removeEventListener('abort',stop);reject(tx.error||Error('Stopped'))};
  signal.addEventListener('abort',stop);
  if(signal.aborted){stop();return}
  try{
   store.delete(IDBKeyRange.bound([type],[type,[]]));
   for(const [i,part] of batch.entries())store.put(part.page,[type,i]);
   store.put({stamp,count,size,keys:batch.map(b=>b.idx)},type)
  }catch(e){stop();reject(e)}
 });
 invalidatePages();return size
}
async function packRead(key){
 const conn=await catalogStore();
 return indexed(conn.transaction('pages').objectStore('pages').get(key))
}
async function buildPackIndex(){
 const exact=new Map(),names=new Map(),oracles=new Map(),pages=[];
 for(const type of allCatalogs){
  const meta=await privateData(type).catch(()=>null)||await packRead(type).catch(()=>null);if(!meta)continue;
  for(const [i,part] of meta.keys.entries()){
   const keys=await unpackJSON(part),page={type,i,stamp:meta.stamp,block:meta.blocks?.[i]};
   pages.push(page);
   for(let j=0;j<keys.length;j++){
    const [k,name,id]=keys[j],n=nameKey(name),entry={page,j,name};
    if(!exact.has(k)||exact.get(k).page.stamp<page.stamp)exact.set(k,entry);
    if(!names.has(n)||names.get(n).page.stamp<page.stamp)names.set(n,entry);
    if(id){
     if(!oracles.has(id))oracles.set(id,new Set());
     oracles.get(id).add(k)
    }
   }
  }
 }
 return {exact,names,oracles,pages}
}
function packedIndex(){
 if(!packLookup)packLookup=buildPackIndex().catch(()=>{packLookup=null;return null});
 return packLookup
}
async function packedPage(page){
 if(!hotPages.has(page)){
  const epoch=packEpoch;
  const pending=(page.block?unpackJSON(page.block):packRead([page.type,page.i]).then(unpackJSON)).then(data=>{
   if(epoch!==packEpoch)throw Error('Catalog updated. Try your search again.');
   return data
  }).catch(e=>{hotPages.delete(page);throw e});
  hotPages.set(page,pending);
  if(hotPages.size>10)hotPages.delete(hotPages.keys().next().value)
 }
 return hotPages.get(page)
}
async function addPacked(refs,rows){
 const index=await packedIndex();if(!index)return rows;
 const groups=new Map();
 refs.forEach((ref,i)=>{
  const entry=ref.set&&ref.collector_number!=null?index.exact.get(collectorKey(ref.set,ref.collector_number)):index.names.get(nameKey(ref.name||''));
  if(!entry||rows[i]?.savedDate>=entry.page.stamp)return;
  if(!groups.has(entry.page))groups.set(entry.page,[]);
  groups.get(entry.page).push([i,entry.j])
 });
 for(const [page,matches] of groups){
  const values=await packedPage(page);
  for(const [i,j] of matches)rows[i]=values[j]
 }
 return rows
}
async function packedVersions(id,existing){
 const index=await packedIndex(),byKey=new Map(existing.map(r=>[r.k,r]));
 for(const k of index?.oracles.get(id)||[]){
  const entry=index.exact.get(k);
  if(entry&&!(byKey.get(k)?.savedDate>=entry.page.stamp))byKey.set(k,(await packedPage(entry.page))[entry.j])
 }
 return [...byKey.values()]
}
async function completeNames(prefix,names){
 const index=await packedIndex(),options=new Map(names.map(n=>[nameKey(n),n]));
 if(index)for(const [key,entry] of index.names)if(key.startsWith(prefix))options.set(key,entry.name);
 return {data:[...options.keys()].sort().slice(0,20).map(k=>options.get(k))}
}
if(typeof window!=='undefined')window.addEventListener('storage',event=>{
 if(event.key?.startsWith('df.catalog.')){invalidatePages();drawCatalog()}
});

// Some browsers refuse large IndexedDB transactions even when reported space is ample.
// The origin-private file API commits its replacement only when close() succeeds.
async function privateCatalogFile(type,create=false){
 const root=await navigator.storage.getDirectory();
 return root.getFileHandle('deckforge-'+type+'-v1.bin',{create})
}
async function privateData(type){
 if(!navigator.storage?.getDirectory)return;
 try{
  const file=await (await privateCatalogFile(type)).getFile();
  if(file.size<4)return;
  const length=new DataView(await file.slice(0,4).arrayBuffer()).getUint32(0);
  if(length>2000000||length+4>file.size)throw Error('Catalog header is incomplete.');
  const meta=JSON.parse(await file.slice(4,4+length).text());
  if(meta.total+4+length!==file.size)throw Error('Catalog file is incomplete.');
  let offset=4+length;
  const keys=[],blocks=[];
  for(const [idx,page] of meta.parts){
   keys.push(file.slice(offset,offset+idx));offset+=idx;
   blocks.push(file.slice(offset,offset+page));offset+=page
  }
  return {...meta,keys,blocks}
 }catch(e){
  if(e.name!=='NotFoundError')throw e
 }
}
async function privateSave(type,batch,stamp,count,signal){
 const handle=await privateCatalogFile(type,true);
 const parts=batch.map(b=>[b.idx.byteLength,b.page.byteLength]);
 const total=parts.reduce((n,[a,b])=>n+a+b,0);
 const header=new TextEncoder().encode(JSON.stringify({parts,stamp,count,total}));
 const len=new DataView(new ArrayBuffer(4));len.setUint32(0,header.byteLength);
 const file=await handle.createWritable();
 try{
  const packet=new Blob([len,header,...batch.flatMap(b=>[b.idx,b.page])]);
  if(signal.aborted)throw Error('Stopped');
  await file.write(packet);
  if(signal.aborted)throw Error('Stopped');
  await file.close()
 }catch(e){await file.abort().catch(()=>{});throw e}
 invalidatePages();return total
}
async function commitPack(type,batch,stamp,count,signal){
 if(navigator.storage?.getDirectory){
  try{return await privateSave(type,batch,stamp,count,signal)}
  catch(e){
   if(signal.aborted)throw e;
   const previous=await privateData(type).catch(()=>null);
   if(previous)throw e
  }
 }
 return commitDatabase(type,batch,stamp,count,signal)
}
