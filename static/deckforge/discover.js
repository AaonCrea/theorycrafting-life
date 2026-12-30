'use strict';
// Each expression is shared by local rules-text matching and Scryfall's Oracle search.
const discoverRoles={
 draw:['Draw',String.raw`\bdraws? (([a-z0-9]+|that many|a number of|up to [a-z0-9]+) )?cards?\b`],
 ramp:['Ramp',String.raw`\badd(s)? (\{|[^.\n]*mana)`,String.raw`\bcreate[s]? [^.\n]*treasure|\bplay [^.\n]*additional lands?`,String.raw`\bsearch your library [^.\n]*(land|forest|plains|island|mountain|swamp)[^.\n]*battlefield`],
 denial:['Denial',String.raw`\bcounter (target|that|all|each) [^.\n]*(spell|ability|abilities)`,String.raw`\b(opponents? (can.t|discards?)|target (player|opponent) discards?)`,String.raw`spells? (your )?opponents? cast cost|(it|creature|permanent) doesn.t untap during|can.t cast spells`],
 removal:['Removal',String.raw`\b(destroy|exile) (up to [a-z]+ )?(other |another )?target [^.\n]*(creature|permanent|artifact|land|planeswalker|enchantment|battle)`,String.raw`return target [^.\n]*(creature|permanent|artifact|land|planeswalker|enchantment|battle)[^.\n]*to (its|their) owners?.`,String.raw`deals? [^.\n]*damage to (any target|target creature)`],
 wipe:['Board wipe',String.raw`\b(destroy|exile|return) (all|each) [^.\n]*(creature|permanent|artifact|enchantment|land|planeswalker)`,String.raw`damage to each creature|all creatures get -`],
 protect:['Protection',String.raw`\b(hexproof|indestructible|protection from|phase(s)? out|shroud)\b`],
 recur:['Recursion',String.raw`\b(return|put|cast|play) [^.\n]*from (a|your|target player.s) graveyard`],
 tutor:['Tutor',String.raw`\bsearch your library for\b`]
};
const effectTests=Object.fromEntries(Object.entries(discoverRoles).map(([k,v])=>[k,new RegExp(v.slice(1).join('|'),'i')]));
const findColors={W:'White',U:'Blue',B:'Black',R:'Red',G:'Green',C:'Colorless'};
const findMatches={mix:'Any mix',exact:'Exactly',include:'Includes all',overlap:'Any of'};
const findSort={cmc:'Mana value',name:'Name',usd:'Lowest price'};
const findDecks=()=>[...db.decks,...db.theories];
const findDeck=id=>id&&findDecks().find(d=>d.id===id);
function freshFilters(){
 const d=tab==='theory'?theory(active):tab==='decks'?deck(active):null;
 return {deckId:d?.id||'',colors:'',relation:'mix',roles:[],join:'or',min:'',max:'',type:'',legal:true,name:'',text:'',sort:'cmc',local:useLocal()}
}
function findMatchColors(chosen,mode,values){
 if(!chosen)return true;
 if(!Array.isArray(values))return false;
 if(!values.length)return chosen.includes('C');
 if(mode==='mix')return values.every(c=>chosen.includes(c));
 if(mode==='overlap')return values.some(c=>chosen.includes(c));
 if(mode==='exact')return values.length===chosen.length&&values.every(c=>chosen.includes(c));
 return [...chosen].every(c=>values.includes(c))
}
function matchesDiscovery(d,f){
 if(!d?.name||d.lang!=='en'||d.digital||d.games&&!d.games.includes('paper'))return false;
 if(f.legal&&d.legalities?.commander!=='legal')return false;
 if(f.limit!=null&&(!d.color_identity||!d.color_identity.every(k=>f.limit.includes(k))))return false;
 const faces=d.card_faces||[];
 // A split card has a combined color field. Double-faced cards can match either face.
 const colorSets=d.colors?[d.colors]:faces.map(face=>face.colors).filter(Array.isArray);
 if(f.colors&&!colorSets.some(v=>findMatchColors(f.colors,f.relation,v)))return false;
 if(f.colors&&f.relation==='mix'&&!f.colors.includes('C')&&colorSets.some(v=>!v.length))return false;
 if(f.min!==''&&(d.cmc==null||d.cmc<Number(f.min))||f.max!==''&&(d.cmc==null||d.cmc>Number(f.max)))return false;
 if(f.name&&!normalize(d.name).includes(normalize(f.name)))return false;
 const types=[d.type_line,...faces.map(face=>face.type_line)].map(t=>(t||'').split(' — ')[0].split(' ')).flat();
 if(f.type&&!types.includes(f.type))return false;
 if(f.text||f.roles.length){
  const text=[d.oracle_text,...faces.map(face=>face.oracle_text)].filter(Boolean).join('\n').replace(/\([^()]*\)/g,'');
  if(f.text&&!normalize(text).includes(normalize(f.text)))return false;
  const match=k=>!(k==='ramp'&&types.includes('Land'))&&effectTests[k].test(text);
  if(f.roles.length&&!(f.join==='and'?f.roles.every(match):f.roles.some(match)))return false
 }
 return true
}
function discoveryQuery(f){
 const parts=['game:paper','lang:en'];
 if(f.legal)parts.push('legal:commander');
 if(f.limit!=null)parts.push('id<='+(f.limit||'C'));
 if(f.colors){
  const v=f.colors.replace('C',''),empty=f.colors.includes('C');
  if(!v)parts.push('c:c');
  else if(f.relation==='mix')parts.push('c<='+v,...(empty?[]:['-c:c']));
  else if(f.relation==='overlap')parts.push('('+[...f.colors].map(c=>'c:'+c).join(' or ')+')');
  else parts.push((f.relation==='exact'?'c=':'c>=')+v)
 }
 if(f.min!=='')parts.push('mv>='+f.min);
 if(f.max!=='')parts.push('mv<='+f.max);
 if(f.type)parts.push('t:'+f.type);
 const quote=s=>'"'+s.replaceAll('\\','\\\\').replaceAll('"','\\"')+'"';
 if(f.name)parts.push('name:'+quote(f.name));
 if(f.text)parts.push('o:'+quote(f.text));
 if(f.roles.length)parts.push('('+f.roles.map(k=>{
  const rx='('+discoverRoles[k].slice(1).map(pattern=>'o:/'+pattern+'/').join(' or ')+')';
  return k==='ramp'?'(-t:land '+rx+')':rx
 }).join(f.join==='and'?' ':' or ')+')');
 return parts.join(' ')
}
function roleSummary(f){
 return [findDeck(f.deckId)?.n,f.name,f.roles.map(k=>discoverRoles[k][0]).join(f.join==='and'?' + ':' or '),f.colors?findMatches[f.relation]+' '+f.colors:'',f.min!==''||f.max!==''?'MV '+(f.min||0)+'–'+(f.max||'∞'):'',f.type,f.text&&'“'+f.text+'”',f.legal?'Commander legal':''].filter(Boolean).join(' · ')
}
let discovery=null;
function formFilters(){
 const fields=new FormData($('form'));
 const deckId=fields.get('deckId'),d=findDeck(deckId);
 return {deckId,limit:d?d.colors:null,colors:fields.getAll('findColor').join(''),relation:fields.get('relation'),roles:fields.getAll('effect'),join:fields.get('join')||'or',
 min:fields.get('minMV'),max:fields.get('maxMV'),type:fields.get('findType'),name:fields.get('findName').trim(),text:fields.get('rules').trim(),legal:fields.has('legal'),sort:fields.get('order'),local:useLocal()||fields.get('source')==='saved'}
}
function updateDiscovery(changed){
 const form=$('form'),exclusive=['exact','include'].includes(form.elements.relation.value);
 const checks=[...form.querySelectorAll('[name=findColor]')],c=checks.at(-1);
 if(exclusive&&c.checked){
  if(changed===c)checks.slice(0,-1).forEach(el=>el.checked=false);
  else if(checks.slice(0,-1).some(el=>el.checked))c.checked=false
 }
 const f=formFilters(),d=findDeck(f.deckId);
 const explain={mix:'Only the selected colors, alone or in combination.',exact:'Must have exactly these colors.',include:'Must have all selected colors. Other allowed colors can appear too.',overlap:'At least one selected color. Other allowed colors can appear too.'};
 $('colorHelp').textContent=(d?'Identity limited to '+(d.colors||'colorless')+'. ':'')+(f.colors?explain[f.relation]:'All card colors, including colorless.');
 $('roleJoin').hidden=f.roles.length<2;
 $('roleHint').textContent=f.roles.includes('denial')?'Denial covers counters, forced discards and restrictions.':f.roles.includes('ramp')?'Ramp includes mana sources, land acceleration and Treasure. Lands are excluded.':'Effects use rules text and may miss unusual wording.';
 $('error').textContent=''
}
function openFinder(filters){
 const f=filters?.roles?filters:freshFilters();
 discovery=null;
 const decks=findDecks().map(d=>[d.id,d.n+' · '+(d.colors||'Colorless')+(d.items?' · Theory':'')]);
 modal('Find cards',`<div class="discover">
 <div class="findLine"><input type="search" name="findName" maxlength="100" value="${esc(f.name)}" placeholder="Card name (optional)" aria-label="Card name" autocomplete="off">${btn('Quick lookup','quickFinder(this.form.elements.findName.value)','gold')}</div>
 <label>Deck color identity<select name="deckId">${optList([['','No deck restriction'],...decks],f.deckId)}</select></label>
 <section><div class="findLine"><strong>Card colors</strong><select name="relation" aria-label="Color matching">${optList(Object.entries(findMatches),f.relation)}</select></div>
 <div class="colorPicks">${Object.entries(findColors).map(([k,label])=>`<label style="--pip:${colors[k]||'#bfc8ce'}"><input type="checkbox" aria-label="${label}" name="findColor" value="${k}" ${f.colors.includes(k)?'checked':''}><span>${k==='C'?'◇':icon(k,17)}</span>${k}</label>`).join('')}</div>
 <small id="colorHelp"></small></section>
 <div class="findRange"><label>Min CMC<input name="minMV" aria-label="Minimum mana value" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${esc(f.min)}"></label><label>Max CMC<input name="maxMV" aria-label="Maximum mana value" type="number" min="0" step="1" inputmode="numeric" placeholder="Any" value="${esc(f.max)}"></label><label>Type<select name="findType">${optList([['','Any type'],...Object.values(orgTypes).map(t=>[t,t])],f.type)}</select></label></div>
 <section><div class="findLine"><strong>Effects</strong><select id="roleJoin" name="join" aria-label="Effect matching">${optList([['or','Any effect'],['and','All effects']],f.join)}</select></div>
 <div class="effectPicks">${Object.entries(discoverRoles).map(([k,[v]])=>`<label><input name="effect" type="checkbox" value="${k}" ${f.roles.includes(k)?'checked':''}><span>${v}</span></label>`).join('')}</div>
 <small id="roleHint"></small></section>
 <label>Rules text<input name="rules" value="${esc(f.text)}" maxlength="110" placeholder="e.g. whenever you cast"></label>
 <div class="split"><label>Search in<select name="source">${optList([...(useLocal()?[]:[['live','Scryfall']]),['saved','Saved cards']],f.local?'saved':'live')}</select></label><label>Sort by<select name="order">${optList(Object.entries(findSort),f.sort)}</select></label></div>
 <label class="check"><input type="checkbox" name="legal" ${f.legal?'checked':''}>Commander legal only</label>
 <div class="discoverFoot">${btn('Reset','openFinder()')}<button class="primary">${icon('search',17)}Search cards</button></div></div>`,()=>runDiscovery(formFilters()));
 dialog.classList.add('reader');
 $('form').onchange=e=>updateDiscovery(e.target);
 updateDiscovery()
}
function runDiscovery(f){
 if(f.min!==''&&f.max!==''&&Number(f.min)>Number(f.max))return err('Minimum mana value cannot exceed maximum.');
 const outside=c=>c!=='C'&&!f.limit.includes(c);
 if(f.limit!=null&&f.colors&&(['include','exact'].includes(f.relation)?[...f.colors].some(outside):[...f.colors].every(outside)))return err('These colors are outside the selected deck. Change the deck or colors.');
 const state=discovery={f,rows:[],seen:new Set(),page:1,more:true,shown:30,total:0,scroll:0,busy:false};
 discoverResults(state);return moreDiscovery(state)
}
function discoverResults(state){
 const f=state.f;
 modal('Card search',`<div class="discoverResults"><div class="findLine">${btn(icon('tune',17)+'Filters','openFinder(discovery.f)','ghost')}<strong id="findCount"></strong></div><small class="searchSummary">${esc(roleSummary(f))}</small><div id="searchMatches"></div><div id="searchNote" role="status"></div><div id="searchMore"></div></div>`);
 dialog.classList.add('reader');
 displayMatches(state);dialog.scrollTop=state.scroll
}
function displayMatches(state){
 if(discovery!==state||!$('searchMatches'))return;
 const {rows,shown,busy,more,f}=state,el=$('searchMatches');
 const owned=new Map();
 for(const c of db.cards)owned.set(nameKey(c.n),(owned.get(nameKey(c.n))||0)+1);
 $('findCount').textContent=(f.local?'Saved':'Scryfall')+' · '+(state.total||rows.length).toLocaleString()+(more&&f.local?'+':'');
 el.innerHTML=rows.slice(0,shown).map((card,i)=>{
  const face=card.card_faces?.[0]||card,img=face.image_uris?.art_crop||card.image_uris?.art_crop;
  const n=owned.get(nameKey(card.name))||0;
  return `<button type="button" class="matchRow" onclick="showMatch(${i})">
   <span class="matchArt">${icon('cards',20)}${!f.local&&img?.startsWith('https://cards.scryfall.io/')?`<img loading="lazy" alt="" src="${esc(img)}" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</span>
   <span class="matchBody"><strong>${esc(card.name)}</strong><small>${esc(card.type_line)} · MV ${esc(card.cmc??'–')}</small><small>${n?`<b>${n} owned</b> · `:''}${card.prices?.usd!=null?money(card.prices.usd):card.prices?.usd_foil!=null?money(card.prices.usd_foil)+' foil':card.prices?.usd_etched!=null?money(card.prices.usd_etched)+' etched':'Unpriced'}</small></span><span class="matchMana">${manaText(face.mana_cost||'')}</span></button>`
 }).join('');
 const note=$('searchNote'),buttons=$('searchMore');buttons.replaceChildren();
 note.textContent=state.issue||(busy?'Searching…':!rows.length&&!more?(f.local?'No saved matches. Try other filters or download the Default Cards catalog.':'No matches. Try a wider mana range or fewer filters.'):state.total>rows.length&&!more?'Showing the first '+rows.length+' matches. Narrow the filters for more.':'');
 if(busy)return;
 if(state.issue&&!f.local)buttons.append(action('Search saved cards',()=>runDiscovery({...f,local:true})));
 if(!rows.length&&f.local)buttons.append(action('Offline downloads',offlinePanel));
 if(rows.length>shown||more)buttons.append(action(state.issue?'Try again':'Show more',()=>{
  if(rows.length>state.shown){state.shown+=30;displayMatches(state)}
  else{state.shown=rows.length+30;moreDiscovery(state)}
 },'ghost full'))
}
async function moreDiscovery(state){
 if(state.busy)return;
 const f=state.f;state.busy=true;state.issue='';displayMatches(state);
 const current=()=>discovery===state&&dialog.open&&$('searchMatches');
 try{
  if(f.local){
   await savedDiscovery(state,current);state.more=false
  }else{
   const params=new URLSearchParams({q:discoveryQuery(f),order:f.sort,dir:'asc',unique:'cards',page:String(state.page)});
   const result=await requestCard('search?'+params);
   if(discovery!==state)return;
   if(result?.local||result?.warnings?.some(w=>/ignored|invalid|unsupported/i.test(w)))throw Error();
   for(const d of result?.data||[]){
    const k=d.oracle_id||nameKey(d.name);
    if(!state.seen.has(k)){state.seen.add(k);state.rows.push(d)}
   }
   state.page++;state.total=result?.total_cards||state.rows.length;state.more=!!result?.has_more
  }
 }catch{
  state.issue=f.local?'Could not read the saved catalog. Check Offline downloads.':'Scryfall search failed. Check your connection or simplify the filters.'
 }finally{state.busy=false;if(current())displayMatches(state)}
}
function discoverySort(order){
 const price=d=>Number(d.prices?.usd??d.prices?.usd_foil??d.prices?.usd_etched??Infinity);
 return (a,b)=>(order==='cmc'?a.cmc-b.cmc:order==='usd'?price(a)-price(b):0)||a.name.localeCompare(b.name)
}
async function savedDiscovery(state,current){
 const seen=new Set(),sort=discoverySort(state.f.sort);let count=0;
 const check=rows=>{
  for(const d of rows){
   const id=d.oracle_id||d.name;
   if(seen.has(id)||!matchesDiscovery(d,state.f))continue;
   seen.add(id);state.rows.push(d)
  }
  if(state.rows.length>900){state.rows.sort(sort);state.rows.length=600}
  count+=rows.length;
  if($('searchNote'))$('searchNote').textContent='Checked '+count.toLocaleString()+' saved printings…'
 };
 const index=await packedIndex();
 if(!current())return;
 for(const page of index?.pages||[]){
  if(!current())return;
  const rows=await packedPage(page);
  if(!current())return;
  check(rows.filter(r=>index.exact.get(r.k)?.page===page))
 }
 const conn=await cardStore();let last;
 while(current()){
  const rows=await indexed(conn.transaction('prints').objectStore('prints').getAll(last?IDBKeyRange.lowerBound(last,true):undefined,350));
  if(!current())return;
  check(rows);if(rows.length<350)break;
  last=rows.at(-1).k
 }
 state.total=seen.size;state.rows.sort(sort);if(state.rows.length>600)state.rows.length=600
}
function showMatch(i){
 const state=discovery,card=state.rows[i],dest=findDeck(state.f.deckId);
 state.scroll=dialog.scrollTop;
 modal(esc(card.name),'<div class="readerButtons"></div><section class="cardFacts"></section>');
 dialog.classList.add('reader');
 const buttons=dialog.querySelector('.readerButtons');
 buttons.append(action('Back to results',()=>discoverResults(state)));
 if(dest?.items)buttons.append(action('Add to '+dest.n,()=>addDiscoveryWant(state,dest,card),'primary'));
 buttons.append(action('Add to collection',()=>{
  const f=card.finishes?.includes('nonfoil')?'Regular':card.finishes?.includes('foil')?'Foil':card.finishes?.includes('etched')?'Etched':'Regular';
  entry(undefined,false,{n:card.name,s:card.set.toUpperCase(),num:card.collector_number,f,type:readType(card),image:cardImage(card.card_faces?.[0]||card,card)||null,data:card});
  $('form').elements.where.value=dest&&!dest.items?dest.id:binder;
  $('form').prepend(action('Back to results',()=>discoverResults(state),'gold'))
 }));
 cardFacts(dialog.querySelector('.cardFacts'),card);
 if(!card.savedDate)rememberPrint(card,true)
}
function addDiscoveryWant(state,d,card){
 const next=structuredClone(d),previous=next.items.find(item=>nameKey(item.n)===nameKey(card.name));
 if(previous&&!/^Basic Land\b/.test(card.type_line||'')){
  return confirmAction('Add another copy?',esc(card.name)+' is already in '+esc(d.n)+'.','Add another',()=>saveWant(),false)
 }
 saveWant();
 function saveWant(){
  try{
   appendWants(next,[{n:card.name,type:readType(card)}]);
   const row=next.items.find(item=>nameKey(item.n)===nameKey(card.name));
   const price=card.prices?.usd??card.prices?.usd_foil??card.prices?.usd_etched;
   if(!row.manual&&price!=null)Object.assign(row,{price:Number(price),date:card.savedDate||Date.now(),print:card.set.toUpperCase()+' #'+card.collector_number});
   localStorage.setItem(key(),JSON.stringify({...db,theories:db.theories.map(x=>x===d?next:x)}));
   Object.assign(d,next);
   render();discoverResults(state);$('searchNote').textContent='Added '+card.name+' to '+d.n;
   $('findCount').textContent='Added to '+d.n
  }catch(e){err(e.name==='QuotaExceededError'?'Not enough space. The deck was unchanged.':e.message)}
 }
}
