'use strict';
// Keep reference data independent of saved copies and user-entered prices.
const printCache=new Map(),rulesCache=new Map(),pendingLookups=new Map();
const referenceKey=s=>'name:'+normalize(s);
const collectorKey=(s,n)=>'print:'+s.toLowerCase()+':'+String(n).replace(/^0+(?=\d)/,'').toLowerCase();
function rememberPrint(data,byName=false){
 if(!data?.name||!data.set||data.lang!=='en')return;
 indexMetrics(data);
 if(!data.savedDate)keepPrints([data]).catch(()=>{});
 const keys=[collectorKey(data.set,data.collector_number)];
 if(byName)keys.push(referenceKey(data.name),referenceKey(data.name.split(' // ')[0]));
 for(const key of keys){
  printCache.delete(key);printCache.set(key,{data,time:Date.now()});
  if(printCache.size>720)printCache.delete(printCache.keys().next().value)
 }
}
let requestLine=Promise.resolve();
function requestCard(path,options={}){
 if(useLocal())return localRequest(path,options);
 const job=requestLine.then(async()=>{
  const pause=220-(Date.now()-lastLookup);if(pause>0)await sleep(pause);
  lastLookup=Date.now();
  const response=await fetch('https://api.scryfall.com/cards/'+path,{...options,headers:{Accept:'application/json',...options.headers},signal:AbortSignal.timeout(12000)});
  if(response.status===404)return null;
  if(!response.ok)throw Error('Card service unavailable');
  return response.json()
 }).catch(async problem=>{
  const backup=await localRequest(path,options);
  if(backup?.savedDate||backup?.data?.length)return backup;
  throw problem
 });
 requestLine=job.catch(()=>{});
 return job
}
async function readPrint(ref){
 const exact=!!(ref.s&&ref.num);
 const key=exact?collectorKey(ref.s,ref.num):referenceKey(ref.n);
 const cached=printCache.get(key);
 if(cached&&(useLocal()||(!cached.data.savedDate&&Date.now()-cached.time<3600000)))return cached.data;
 if(pendingLookups.has(key))return pendingLookups.get(key);
 const path=exact?encodeURIComponent(ref.s.toLowerCase())+'/'+encodeURIComponent(ref.num.replace(/^0+(?=\d)/,''))+'/en':'named?exact='+encodeURIComponent(ref.n.replaceAll('’',"'"));
 const job=requestCard(path).then(data=>{
  if(!data?.name||data.lang!=='en')return null;
  rememberPrint(data,!exact);return data
 }).finally(()=>pendingLookups.delete(key));
 pendingLookups.set(key,job);return job
}
const colorWords={W:'White',U:'Blue',B:'Black',R:'Red',G:'Green',T:'Tap',Q:'Untap',C:'Colorless',S:'Snow',P:'Phyrexian'};
function manaText(text){
 return esc(text).replace(/\{([0-9A-Z/+\-∞]+)\}/g,(_,s)=>{
  const label=s.split('/').map(k=>colorWords[k]||k).join(' / ');
  const glyph=/^[WUBRG]$/.test(s)?icon(s,15):s;
  return `<span class="costmark" style="background:${colors[s]||'#d5d5da'}" aria-label="${label}" title="${label}">${glyph}</span>`
 })
}
const pretty=s=>String(s||'Unknown').replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
function field(k,v){return `<div><small>${k}</small><span>${v}</span></div>`}
function cardImage(f,d){
 const src=f.image_uris?.normal||d.image_uris?.normal;
 return src?.startsWith('https://cards.scryfall.io/')?src:''
}
function cardFacts(host,data,faceIndex=0){
 const faces=data.card_faces?.length?data.card_faces:[data],face=faces[faceIndex],multi=faces.length>1;
 const src=cardImage(face,data),text=face.oracle_text??data.oracle_text;
 const manaCost=face.mana_cost??data.mana_cost,identity=[...'WUBRG'].filter(k=>data.color_identity?.includes(k));
 const stats=[face.power!=null?['Power / toughness',face.power+' / '+face.toughness]:null,face.loyalty!=null?['Loyalty',face.loyalty]:null,face.defense!=null?['Defense',face.defense]:null,face.hand_modifier!=null?['Hand modifier',face.hand_modifier]:null,face.life_modifier!=null?['Life modifier',face.life_modifier]:null].filter(Boolean);
 const legality=data.legalities?.commander;
 const prices=[['Regular',data.prices?.usd],['Foil',data.prices?.usd_foil],['Etched',data.prices?.usd_etched]].filter(([,v])=>v!=null);
 const url=data.scryfall_uri?.startsWith('https://scryfall.com/')?data.scryfall_uri:null;
 const art=src?`<button type="button" class="paper" aria-label="Enlarge ${esc(face.name)}" aria-expanded="false"><img class="printing" src="${esc(src)}" alt="${esc(face.name)} card" referrerpolicy="no-referrer"><span class="lens">${icon('search',16)}</span></button>`:'';
 const chooser=multi?`<div class="faces">${faces.map((f,i)=>`<button type="button" aria-pressed="${i===faceIndex}">${esc(f.name||'Face '+(i+1))}</button>`).join('')}</div>`:'';
 host.innerHTML=`${chooser}<div class="readGrid ${src?'':'noArt'}">${art}<div class="basics">
 <div class="headCost">${manaCost?`<span aria-label="Mana cost ${esc(manaCost)}">${manaText(manaCost)}</span>`:'<span class="muted">No mana cost</span>'}${data.cmc!=null?`<small>${multi?'Card mana value':'Mana value'} ${esc(data.cmc)}</small>`:''}</div>
 <h3>${esc(face.type_line||data.type_line)}</h3>
 <div class="numbers">${stats.map(([k,v])=>field(k,esc(v))).join('')}${field('Color identity',identity.length?identity.map(k=>manaText('{'+k+'}')).join(''):'Colorless')}${field('Commander',`<span class="${legality==='legal'?'price':'gold'}">${esc(pretty(legality))}</span>`)}</div>
 </div>
 <div class="rulesText"><h4>Oracle text</h4>${text?text.split('\n').map(t=>`<p>${manaText(t)}</p>`).join(''):'<p class="muted">No rules text on this face.</p>'}
 ${face.flavor_text?`<p class="flavor">${esc(face.flavor_text)}</p>`:''}</div>
 </div>
 ${data.savedDate?'<small class="gold">Saved reference · '+new Date(data.savedDate).toLocaleDateString()+' · Prices and legality may have changed.</small>':''}
 <div class="printinfo">
 <div class="printname">${esc(data.set_name)}<small>${esc(data.set.toUpperCase())} #${esc(data.collector_number)} · ${esc(pretty(data.rarity))}${data.released_at?' · '+esc(data.released_at):''}</small><small>${face.artist||data.artist?'Illustrated by '+esc(face.artist||data.artist):''}</small></div>
 <div class="prices">${prices.length?prices.map(([k,v])=>field(k,money(v))).join(''):'<small>No USD estimate for this printing</small>'}</div></div>
 <details class="notes"><summary>Card rulings ${icon('chev',16)}</summary><div role="status"></div></details>
 <div class="sourceLine"><small>Card data, art and USD estimates from Scryfall</small>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">View on Scryfall</a>`:''}</div>`;
 host.querySelectorAll('.faces button').forEach((b,i)=>b.onclick=()=>{if(i!==faceIndex)cardFacts(host,data,i)});
 const paper=host.querySelector('.paper');
 if(paper){
  paper.onclick=()=>{
   const expanded=paper.closest('.readGrid').classList.toggle('magnified');
   paper.setAttribute('aria-expanded',String(expanded));paper.setAttribute('aria-label',(expanded?'Shrink ':'Enlarge ')+face.name);
   paper.querySelector('.lens').innerHTML=icon(expanded?'close':'search',16);
   if(!expanded)host.scrollIntoView({block:'nearest'})
  };
  paper.querySelector('img').onerror=()=>{paper.parentElement.classList.add('noArt');paper.remove()}
 }
 const notes=host.querySelector('.notes');
 notes.ontoggle=()=>{if(notes.open&&!notes.dataset.started){notes.dataset.started='yes';loadNotes(notes,data.id)}}
}
async function loadNotes(notes,id){
 const body=notes.querySelector('div');body.textContent='Looking up rulings…';
 try{
 let list=rulesCache.get(id);
 if(!list){
  const result=await requestCard(encodeURIComponent(id)+'/rulings');
  if(!Array.isArray(result?.data))throw Error();
  list=result.data;rulesCache.set(id,list)
 }
 body.innerHTML=list.length?list.map(r=>`<article><small>${esc(r.published_at)} · ${esc(r.source==='wotc'?'Wizards of the Coast':pretty(r.source))}</small><p>${manaText(r.comment)}</p></article>`).join(''):'No rulings listed for this card.'
 }catch{delete notes.dataset.started;body.textContent='Rulings unavailable. Close and reopen this section to try again.'}
}
function action(label,fn,cls='ghost'){
 const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;return b
}
async function populateReader(host,ref,kind,callback){
 const exact=!!(ref.s&&ref.num);
 const token=document.createElement('div');token.className='loadingcard';token.setAttribute('role','status');token.textContent='Loading card details…';host.replaceChildren(token);
 const current=()=>token.isConnected&&dialog.open;
 try{
 const data=await readPrint(ref);
 if(!current())return;
 if(!data||exact&&ref.n&&nameKey(ref.n)!==nameKey(data.name)&&!data.card_faces?.some(f=>nameKey(f.name)===nameKey(ref.n))){
  token.textContent=!data&&useLocal()?'This card is not in your offline downloads.':!data?(exact?'No English printing found for this set and number.':'No exact match. Check the spelling or search for another card.'):'This set and number match '+data.name+', not '+ref.n+'. Your saved card is unchanged.';
  if(exact&&ref.n)token.append(action('Show reference by name',()=>populateReader(host,{n:ref.n},'reference',callback),'gold'));
  return
 }
 const label=kind==='owned'&&exact?'Your printing · '+ref.f:kind==='estimate'&&exact?'Printing used for estimate':kind==='lookup'?'Search result':'Reference printing';
 host.innerHTML=`<div class="refline">${esc(label)} · ${esc(data.set.toUpperCase())} #${esc(data.collector_number)}</div><section class="cardFacts"></section>`;
 cardFacts(host.querySelector('.cardFacts'),data);
 callback?.(data)
 }catch{
 if(!current())return;
 token.textContent='Couldn’t load this card. Check your connection and try again.';
 token.append(action('Try again',()=>populateReader(host,ref,kind,callback),'gold'))
 }
}
function reader(ref,kind,statusText,buttons){
 modal(esc(ref.n),`<div class="cardMenu"><div class="readerStatus">${statusText}</div><div class="readerButtons"></div></div><div class="refHost"></div>`);
 dialog.classList.add('reader');
 const panel=dialog.querySelector('.readerButtons');
 panel.append(...buttons);
 populateReader(dialog.querySelector('.refHost'),ref,kind,data=>{
  dialog.querySelector('h2').textContent=data.name
 })
}
function detail(id){
 const c=card(id);if(!c)return;
 reader(c,'owned',`<strong class="long">${physicalPlace(c)}</strong>${c.loc!==binder&&address(c)?'<small class="long">Home · '+esc(address(c))+'</small>':''}<small>${copyTags(c)}</small><small>Copy ${id.slice(0,6)} · ${plural(c.uses.length,'deck')}</small>`,[action('Manage copy',()=>manageCopy(id),'primary')])
}
function wantDetails(id){
 const d=theory(active),c=d.items.find(o=>o.id===id),line=compare(d,db.cards).items.find(o=>o.id===id);
 const match=!c.manual&&typeof c.print==='string'&&c.print.match(/^([a-z0-9]+) #([^ ]+)/i);
 const ref=match?{n:c.n,s:match[1],num:match[2]}:{n:c.n};
 const buttons=[action('Edit card',()=>editWant(id),'ghost')];
 if(line.need)buttons.push(action('Record a purchase',()=>acquire(id),'primary'));
 reader(ref,'estimate',`<strong>${line.owned} of ${line.qty} ${d.spares?'available':'owned'}</strong><small>${line.need?line.need+' to buy'+(line.cost==null?' · Unpriced':' · '+money(line.cost)+(c.manual?' manual':' estimated')):'No purchase needed'}</small>`,buttons)
}
function quickFinder(term=''){
 modal('Find a card',`<div class="toolbar findbar"><input type="search" required maxlength="140" placeholder="Card name" aria-label="Card name" id="findTerm" autocomplete="off" autofocus><button class="primary">${icon('search')}Search</button></div><div id="matches" class="stack tight" role="status">Enter a name or part of one to see a card’s artwork, rules and print details.</div>`,()=>searchReferences());
 $('findTerm').value=term;
 $('findTerm').focus();
 $('findTerm').oninput=()=>{$('matches').replaceChildren()}
}
async function searchReferences(){
 const term=$('findTerm').value.trim(),matches=$('matches');
 if(term.length<2)return err('Type at least two characters.');
 err('');const token=document.createElement('small');token.textContent='Searching Scryfall…';matches.replaceChildren(token);
 try{
 const r=await requestCard('autocomplete?q='+encodeURIComponent(term));
 if(!token.isConnected||!dialog.open)return;
 const names=r?.data||[];
 if(!names.length){matches.textContent=useLocal()?'No saved match. Try the beginning of a card name.':'No cards found. Try a shorter name.';return}
 const exact=names.find(n=>nameKey(n)===nameKey(term));
 if(exact||names.length===1)return foundCard(exact||names[0]);
 matches.replaceChildren(...names.slice(0,20).map(n=>action(n,()=>foundCard(n),'suggestion')))
 }catch{if(token.isConnected)matches.textContent='Search unavailable. Try again later.'}
}
function foundCard(n){
 const copies=db.cards.filter(o=>nameKey(o.n)===nameKey(n));
 const buttons=[action('Search again',quickFinder)];
 if(tab==='theory'&&theory(active))buttons.push(action('Add to draft',()=>{editWant();$('wantname').value=n;previewWant(n)},'primary'));
 reader({n},'lookup',`<strong>${copies.length} owned</strong><small>${[...new Set(copies.map(physicalPlace))].join(', ')||'Outside your collection'}</small>`,buttons)
}
function previewWant(n){
 const host=$('suggest'),form=$('form');
 if(!host||!n.trim())return;
 populateReader(host,{n},'reference',data=>{
 if(form.elements.kind.value==='Unsorted')form.elements.kind.value=readType(data)
 })
}
