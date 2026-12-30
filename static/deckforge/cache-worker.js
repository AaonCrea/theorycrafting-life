'use strict';
// Only immutable public app files. Never cache identity, redirect, query or API responses.
const bundle='df-shell-14-web-1';
const parts=['index.html','manifest.webmanifest','mark.svg','icon-180.png','icon-192.png','icon-512.png','style.css','reader.css','analysis.css','mana.css','scan.css','play.css','organize.css','finish.css','lists.css','covers.css','discover.css',
 'model.js','types.js','builder.js','reader.js','odds.js','mana.js','color-view.js','analysis.js','hands.js','scan.js','portraits.js','play.js','offline.js','organize.js','lists.js','covers.js','discover.js','app.js',
 ...Array.from({length:4},(_,n)=>'deck'+n+'.webp'),...Array.from({length:9},(_,n)=>'item'+n+'.webp')];
const scanner=['tesseract.min.js','worker.min.js','eng.traineddata','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'].map(x=>'ocr/'+x);
const asset=f=>new URL(f,self.registration.scope).href;
const known=new Set([...parts,...scanner].map(asset));
async function storeFiles(){
 const cache=await caches.open(bundle);
 for(let i=0;i<parts.length;i+=6){
  await Promise.all(parts.slice(i,i+6).map(async name=>{
   // Pages redirects index.html to its directory. Fetch the canonical URL directly.
   const url=asset(name),res=await fetch(name==='index.html'?asset('./'):url,{cache:'reload',redirect:'error'});
   if(!res.ok||(name==='index.html'?!((await res.clone().text()).includes('src="play.js"')):(res.headers.get('content-type')||'').includes('text/html')))throw Error('App file unavailable');
   await cache.put(url,res)
  }))
 }
 await self.skipWaiting()
}
self.addEventListener('install',e=>e.waitUntil(storeFiles()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('df-shell-')&&k!==bundle)await caches.delete(k);
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin==='https://cards.scryfall.io'&&req.destination==='image'){
  event.respondWith((async()=>{
   try{
    const art=await caches.open('df-art-1'),stored=await art.match(url.href);
    if(stored)return stored;
    const res=await fetch(url.href,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});
    if(res.ok&&res.headers.get('content-type')?.startsWith('image/')){
     try{
      await art.put(url.href,res.clone());const keys=await art.keys();
      for(const key of keys.slice(0,Math.max(0,keys.length-120)))await art.delete(key)
     }catch{}
    }
    return res
   }catch{return fetch(req)}
  })());return
 }
 const path=url.href===asset('./')?asset('index.html'):url.href;
 if(!known.has(path))return;
 event.respondWith((async()=>{
  const cacheName=scanner.some(file=>path===asset(file))?'df-scanner-1':bundle;
  const copy=await caches.match(path,{cacheName});
  if(cacheName==='df-scanner-1'&&copy)return copy;
  // Refresh online and use the saved app when the connection is down.
  try{return await fetch(req)}catch(e){if(copy)return copy;throw e}
 })())
});
