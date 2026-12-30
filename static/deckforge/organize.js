'use strict';
// A storage address survives swaps. Only loc and uses participate in deck movement.
const grades={NM:'Near mint',LP:'Lightly played',MP:'Moderately played',HP:'Heavily played',DMG:'Damaged'};
const copyCount=n=>n+(n===1?' copy':' copies');
const placeKey=s=>normalize(s||'');
const address=c=>[c.home,c.page&&'Page '+c.page,c.slot&&'Slot '+c.slot].filter(Boolean).join(' · ');
const physicalPlace=c=>c.loc===binder?esc(address(c)||'Binder'):nameOf(c.loc);
const copyTags=c=>[info(c),c.condition&&esc(c.condition),c.trade&&'<span class="tradeMark">For trade</span>'].filter(Boolean).join(' · ');
const placeNames=()=>[...new Set([...(db.places||[]),...db.cards.map(c=>c.home).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
function validateStorage(c){
 for(const [k,max] of [['home',80],['page',20],['slot',20]])if(c[k]!==undefined&&(typeof c[k]!=='string'||c[k].length>max))throw Error();
 if(c.condition!==undefined&&(typeof c.condition!=='string'||!Object.hasOwn(grades,c.condition)))throw Error();
 if(c.trade!==undefined&&typeof c.trade!=='boolean')throw Error()
}
function optList(items,selected){
 return items.map(([k,v])=>`<option value="${esc(k)}" ${k===selected?'selected':''}>${esc(v)}</option>`).join('')
}
function storageFields(c={},bulk=false,expand=false){
 const places=placeNames();
 return `<details class="orgPanel" ${expand?'open':''}><summary>${icon('box',17)}Storage &amp; condition</summary><div class="stack tight">
 <label>Home location<input name="home" value="${esc(c.home)}" list="addresses" placeholder="Red binder, shelf 2, trade box…" maxlength="80" autocomplete="off"></label>
 <datalist id="addresses">${optList(places.map(p=>[p,p]))}</datalist>
 <div class="split"><label>Page / divider<input name="page" maxlength="20" value="${esc(c.page)}" placeholder="12"></label><label>Slot / pocket<input name="slot" maxlength="20" value="${esc(c.slot)}" placeholder="B3"></label></div>
 <small>The home stays on file while the card is in a deck.${bulk?' Blank address fields stay unchanged. Use the checkbox below to replace the entire address.':''}</small>
 ${bulk?'<label class="check"><input type="checkbox" name="replace">Clear previous address before applying</label>':''}
 <label>Condition<select name="condition">${optList([...(bulk?[['keep','Keep current']]:[]),['','Ungraded'],...Object.entries(grades).map(([k,v])=>[k,k+' · '+v])],bulk?'keep':c.condition||'')}</select></label>
 ${bulk?'<label>Trade status<select name="trade"><option value="keep">Keep current</option><option value="yes">For trade</option><option value="no">Keep in collection</option></select></label>':`<label class="check"><input type="checkbox" name="trade" value="yes" ${c.trade?'checked':''}>Available for trade</label>`}
 </div></details>`
}
function applyStorage(copies,f,bulk=false){
 const names=placeNames(),change={};
 for(const k of ['home','page','slot']){
  const v=(f.get(k)||'').trim();
  if(!bulk||v||f.has('replace'))change[k]=(k==='home'&&names.find(n=>placeKey(n)===placeKey(v)))||v
 }
 if(f.get('condition')!=='keep')change.condition=f.get('condition');
 if(f.get('trade')!=='keep')change.trade=f.get('trade')==='yes';
 if(!Object.keys(change).length)throw Error('Choose at least one change.');
 for(const c of copies){
  for(const [k,v] of Object.entries(change)){if(v)c[k]=v;else delete c[k]}
  if(c.home&&!names.includes(c.home))names.push(c.home)
 }
 db.places=names
}
function storageMenu(){
 const names=placeNames();
 modal('Storage',`<p>Give a binder, box, drawer or shelf a name. Use Organize to file several copies at once.</p>
 <div class="orgNew"><label>New location<input name="place" maxlength="80" placeholder="Trade binder" required></label><button class="primary">Add</button></div>
 <div class="placeRows">${[...names,''].map((p,i)=>{
  const list=db.cards.filter(c=>(c.home||'')===p),inDeck=list.filter(c=>c.loc!==binder).length;
  return `<div>${btn(`<span class="long">${esc(p||'No home assigned')}<small>${list.length-inDeck} in storage · ${inDeck} in decks</small></span>`,`browsePlace(${i})`,'placeBrowse') }${p?btn('Edit',`editPlace(${i})`,'gold tiny'):''}</div>`
 }).join('')}</div>`,f=>{
  const p=f.get('place').trim();
  if(!p||names.some(n=>placeKey(n)===placeKey(p)))return err('Enter a unique location name.');
  db.places=names.concat(p);persist();storageMenu()
 })
}
function editPlace(i){
 const names=placeNames(),p=names[i],cards=db.cards.filter(c=>c.home===p);
 modal('Edit location',`<label>Location name<input name="place" maxlength="80" value="${esc(p)}" required></label>
 <p>Renaming updates ${copyCount(cards.length)}. Move all copies out before removing a location.</p>
 <button class="primary">Save name</button>${cards.length?'':btn('Remove empty location',`removePlace(${i})`,'danger')}`,f=>{
  const v=f.get('place').trim();
  if(!v||names.some(n=>n!==p&&placeKey(n)===placeKey(v)))return err('Enter a unique location name.');
  for(const c of cards)c.home=v;
  if(org.home==='@'+p)org.home='@'+v;
  names[i]=v;db.places=names;done('Storage updated')
 })
}
function removePlace(i){
 const names=placeNames(),p=names[i];
 if(db.cards.some(c=>c.home===p))return;
 names.splice(i,1);db.places=names;if(org.home==='@'+p)delete org.home;
 done('Empty location removed')
}
function browsePlace(i){
 const p=placeNames()[i];
 dialog.close();resetOrg();query='';filter='all';org.home=p?'@'+p:'none';collection()
}
let org={},visibleCopies=[],picking=false,selectedCopies=new Set(),orgEpoch=0,orgDelay,orgRefs=new Map(),catalogResults=[];
function resetOrg(){
 org={};picking=false;selectedCopies.clear();orgEpoch++;clearTimeout(orgDelay);visibleCopies=[];catalogResults=[];orgRefs.clear()
}
function togglePicking(){
 picking=!picking;selectedCopies.clear();showRows()
}
function pickPhysical(id,on){
 if(on)selectedCopies.add(id);else selectedCopies.delete(id);
 updateSelection()
}
function updateSelection(){
 const count=selectedCopies.size;
 $('editMany').textContent='Edit selected ('+count+')';$('editMany').disabled=!count;
 $('allShown').textContent=count&&count===visibleCopies.length?'Deselect all':'Select all'
}
function chooseShown(){
 const all=selectedCopies.size!==visibleCopies.length;
 selectedCopies=new Set(all?visibleCopies.map(c=>c.id):[]);
 document.querySelectorAll('.bulkRow input').forEach(el=>el.checked=all);updateSelection()
}
function editMany(){
 const cards=visibleCopies.filter(c=>selectedCopies.has(c.id));
 if(!cards.length)return;
 modal('Edit '+copyCount(cards.length),'<p>Changes apply to every selected copy. Deck assignments stay as they are.</p>'+storageFields({},true,true)+'<button class="primary">Update '+copyCount(cards.length)+'</button>',f=>{
  const before=db,selected=new Set(cards);
  const next=db.cards.map(c=>selected.has(c)?{...c}:c);
  const updates=next.filter((_,i)=>selected.has(db.cards[i]));
  const originalPlaces=db.places;
  applyStorage(updates,f,true);
  db={...before,cards:next};
  persist();
  if(!storageOK){
   db=before;db.places=originalPlaces;
   return err('Could not save these changes. Your original copies are unchanged. Check available storage.')
  }
  selectedCopies.clear();picking=false;dialog.close();render();toast('Updated '+copyCount(cards.length))
 })
}
function bulkRows(g){
 return g.copies.map(c=>`<label class="cardline bulkRow"><input type="checkbox" ${selectedCopies.has(c.id)?'checked':''} onchange="pickPhysical('${c.id}',this.checked)"><span class="namepart">${esc(c.n)}<small>${copyTags(c)||esc(c.f)} · ${c.id.slice(0,6)}</small></span><span class="where long">${physicalPlace(c)}</span></label>`).join('')
}

const orgTypes={Creatures:'Creature',Artifacts:'Artifact',Enchantments:'Enchantment',Instants:'Instant',Sorceries:'Sorcery',Planeswalkers:'Planeswalker',Battles:'Battle',Lands:'Land'};
const orgLabels={color:'Color',identity:'Identity',type:'Type',sub:'Subtype',minMV:'MV ≥',maxMV:'MV ≤',keyword:'Keyword',rules:'Text',set:'Set',rarity:'Rarity',legal:'Commander',finish:'Finish',low:'USD ≥',high:'USD ≤',assigned:'Assignment',condition:'Condition',home:'Home',trade:'Trade',dupes:'Duplicates'};
function orgChoices(){
 return {type:categories.map(t=>[t,t]),rarity:['common','uncommon','rare','mythic','special','bonus'].map(r=>[r,pretty(r)]),
 legal:[['yes','Legal'],['no','Banned or not legal']],finish:['Regular','Foil','Etched'].map(f=>[f,f]),
 assigned:[['free','Unassigned'],['used','Assigned'],['shared','Shared by decks']],condition:[['none','Ungraded'],...Object.entries(grades)],
 home:[['none','No home assigned'],...placeNames().map(n=>['@'+n,n])],trade:[['yes','For trade'],['no','Keep in collection']],dupes:[['yes','Duplicates only']]}
}
function orgDialog(){
 const choices=orgChoices();
 const select=(k,label)=>`<label>${label}<select name="${k}">${optList([['','Any'],...choices[k]],org[k])}</select></label>`;
 const input=(k,label,placeholder,number=false)=>`<label>${label}<input name="${k}" value="${esc(org[k])}" placeholder="${placeholder}" ${number?'type="number" inputmode="decimal" min="0" step="any"':'maxlength="120"'}></label>`;
 const swatches=(k,label)=>`<fieldset class="orgColors"><legend>${label}</legend>${[...'WUBRGC'].map(v=>`<label><input type="checkbox" name="${k}" value="${v}" ${org[k]?.includes(v)?'checked':''} onchange="exclusiveColor(this)"><span style="--tint:${colors[v]||'#bbbec8'}">${v==='C'?'◇':icon(v,17)}</span>${v==='C'?'Colorless':colorWords[v]}</label>`).join('')}</fieldset>`;
 modal('Filters',`<div class="orgForm">
 ${swatches('color','Card color') }${swatches('identity','Color identity')}
 <small>Matches all selected colors. Multicolor cards can match. Choose Colorless by itself.</small>
 <div class="split">${select('type','Card type')}${input('sub','Subtype','Dragon')}</div>
 <div class="split">${input('minMV','Min mana value','0',true)}${input('maxMV','Max mana value','Any',true)}</div>
 ${input('keyword','Keyword ability','Haste') }${input('rules','Rules text','Draw a card')}
 <div class="split">${select('legal','Commander')}${select('rarity','Rarity')}</div>
 <div class="split">${input('set','Set code or name','CMM')}${select('finish','Finish')}</div>
 <div class="split">${input('low','Min price ($)','0.00',true)}${input('high','Max price ($)','Any',true)}</div>
 <small>Price ranges use saved USD estimates for the selected printing and finish. Unknown prices are excluded.</small>
 ${filter==='unowned'?'':`<h3>Physical copies</h3>${select('home','Home location')}<div class="split">${select('assigned','Deck assignment')}${select('dupes','Copies owned')}</div><div class="split">${select('condition','Condition')}${select('trade','Trade status')}</div>`}
 </div><div class="orgFoot">${btn('Reset','clearOrg()','gold')}<button class="primary">Apply filters</button></div>`,f=>{
  const next={};
  for(const key of Object.keys(orgLabels)){
   const value=f.getAll(key).join('').trim();if(value)next[key]=value
  }
  for(const [a,b] of [['minMV','maxMV'],['low','high']])if(next[a]&&next[b]&&Number(next[a])>Number(next[b]))return err('The minimum must be at or below the maximum.');
  org=next;dialog.close();showRows()
 })
}
function exclusiveColor(el){
 if(el.checked)for(const input of el.closest('fieldset').querySelectorAll('input'))if(input!==el&&(input.value==='C'||el.value==='C'))input.checked=false
}
function scopeChange(value){
 filter=value;
 if(value==='unowned'){picking=false;for(const k of ['home','assigned','trade','condition','dupes'])delete org[k]}
 showRows()
}
function clearOrg(){
 dialog.close();org={};showRows()
}
function quickOrg(k,v){
 if(org[k]===v)delete org[k];else org[k]=v;showRows()
}
function orgTools(){
 const options=orgChoices(),keys=Object.keys(org),physical=filter!=='unowned';
 const quick=[...(!active?[['assigned','free','Unassigned']]:[]),['dupes','yes','Duplicates'],['trade','yes','For trade']];
 const summary=keys.map(k=>{
  const v=org[k],label=['identity','color'].includes(k)?[...v].map(s=>colorWords[s]).join(' + '):options[k]?.find(x=>x[0]===v)?.[1]||v;
  return btn(esc(['trade','dupes','assigned'].includes(k)?label:orgLabels[k]+' '+label)+icon('close',13),`delete org['${k}'];showRows()`,'orgTag')
 }).join('');
 $('orgBar').innerHTML=`<div class="orgTools">
 ${btn(icon('tune',16)+'Filters'+(keys.length?' ('+keys.length+')':''),'orgDialog()','orgButton'+(keys.length?' lit':''))}
 ${physical&&!active?btn(icon('box',16)+'Storage','storageMenu()','orgButton'):''}
 ${physical?btn(picking?'Done selecting':icon('edit',15)+'Organize','togglePicking()','orgButton'+(picking?' lit':'')):''}
 ${physical&&!picking?`<div class="orgQuick">${quick.map(([k,v,label])=>btn(label,`quickOrg('${k}','${v}')`,'orgChip'+(org[k]===v?' on':''))).join('')}</div>`:''}</div>
 ${keys.length?`<div class="orgSummary">${summary}${btn('Clear filters','clearOrg()','gold tiny')}</div>`:''}`
}
function rangeTest(value,min,max){
 return (!min&&!max)||(value!=null&&value!==''&&Number.isFinite(+value)&&(!min||+value>=+min)&&(!max||+value<=+max))
}
function colorTest(pick,values){
 return !pick||Array.isArray(values)&&(pick==='C'?values.length===0:[...pick].every(k=>values.includes(k)))
}
const orgPrice=(c,d)=>c.price??d?.prices?.[{Regular:'usd',Foil:'usd_foil',Etched:'usd_etched'}[c.f||'Regular']];
function copyMatch(c,f,counts){
 return (!f.home||(f.home==='none'?!c.home:f.home==='@'+c.home))&&
 (!f.condition||(f.condition==='none'?!c.condition:c.condition===f.condition))&&
 (!f.trade||!!c.trade===(f.trade==='yes'))&&(!f.finish||c.f===f.finish)&&
 (!f.assigned||(f.assigned==='free'?!c.uses.length:f.assigned==='used'?c.uses.length>0:c.uses.length>1))&&
 (!f.dupes||counts.get(nameKey(c.n))>1)
}
function metadataMatch(c,d,f){
 if(!rangeTest(d?.cmc,f.minMV,f.maxMV)||!rangeTest(orgPrice(c,d),f.low,f.high))return false;
 if(f.set&&normalize(f.set)!==normalize(c.s||d?.set||'')&&normalize(f.set)!==normalize(d?.set_name||''))return false;
 if(f.rarity&&d?.rarity!==f.rarity)return false;
 if(f.legal&&(!d?.legalities?.commander||(d.legalities.commander==='legal')!==(f.legal==='yes')))return false;
 if(!colorTest(f.identity,d?.color_identity))return false;
 const faces=d?.card_faces||[];
 if(f.color&&!colorTest(f.color,d?.colors||(faces.length&&faces.every(o=>o.colors)?[...new Set(faces.flatMap(o=>o.colors))]:null)))return false;
 if(f.keyword&&!d?.keywords?.some(k=>normalize(k)===normalize(f.keyword)))return false;
 if(f.rules&&!normalize([d?.oracle_text,...faces.map(o=>o.oracle_text)].join(' ')).includes(normalize(f.rules)))return false;
 if(f.type||f.sub){
  const lines=(faces.length?faces:[d]).map(o=>(o?.type_line||'').split(' — '));
  if(f.type&&cardType(c)!==f.type&&!(orgTypes[f.type]&&lines.some(([line])=>line.split(' ').includes(orgTypes[f.type]))))return false;
  if(f.sub&&!lines.some(([,sub])=>normalize(sub||'').includes(normalize(f.sub))))return false
 }
 return true
}
const orgKey=c=>c.s&&c.num?collectorKey(c.s,c.num):referenceKey(nameKey(c.n));
const orgRef=c=>c.s&&c.num?{set:c.s.toLowerCase(),collector_number:String(c.num).replace(/^0+(?=\d)/,'')}:{name:c.n.split(' // ')[0]};
function needsData(c,f){
 return !!(f.color||f.identity||f.minMV||f.maxMV||f.keyword||f.rules||f.legal||f.rarity||f.sub||(f.set&&normalize(f.set)!==normalize(c.s||''))||((f.low||f.high)&&c.price==null)||(f.type&&cardType(c)!==f.type&&f.type!=='Unsorted'))
}
function missingData(c,d,f){
 return needsData(c,f)&&(!d||(f.keyword&&!d.keywords)||(f.color&&!d.colors&&!d.card_faces?.every(face=>face.colors)))
}

let orgMissing=[];
async function readOrgData(cards,token){
 const refs=[...new Map(cards.filter(c=>needsData(c,org)).map(c=>[orgKey(c),c])).values()];
 for(let i=0;i<refs.length&&token===orgEpoch;i+=300){
  const part=refs.slice(i,i+300);
  const data=await localPrints(part.map(orgRef)).catch(()=>[]);
  if(token!==orgEpoch)return;
  part.forEach((c,j)=>{
   const k=orgKey(c),d=data[j],recent=printCache.get(k)?.data;
   if(d||recent)orgRefs.set(k,recent&&!recent.savedDate?recent:d||recent)
  })
 }
}
function coverageNote(list){
 orgMissing=[...new Map(list.filter(c=>missingData(c,orgRefs.get(orgKey(c)),org)).map(c=>[orgKey(c),c])).values()];
 const byName=list.some(c=>!c.s)&&(org.set||org.rarity||org.low||org.high);
 $('orgNote').innerHTML=(orgMissing.length?`<div class="orgNotice"><span>${orgMissing.length} unique card names or printings need details. Results may be incomplete.${useLocal()?' Connect to update.':''}</span>${useLocal()?'':btn('Load details','fillOrgData()','gold tiny')}</div>`:'')+(byName?'<small>For unspecified printings, set, rarity and price use a reference printing when available.</small>':'')
}
async function fillOrgData(){
 const batch=orgMissing.slice(),token=orgEpoch;
 let issue='';
 if(!visibleCopies.length&&filter!=='unowned')$('results').innerHTML='';
 try{
  for(let i=0;i<batch.length&&orgEpoch===token&&!useLocal()&&$('orgNote');i+=75){
   $('orgNote').textContent='Loading details · '+i+' of '+batch.length+'…';
   const res=await requestCard('collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:batch.slice(i,i+75).map(orgRef)})});
   if(!res?.data||res.local)throw Error();
   if(orgEpoch!==token)return;
   for(const d of res.data){
    if(d.lang!=='en')continue;
    orgRefs.set(collectorKey(d.set,d.collector_number),d);orgRefs.set(referenceKey(nameKey(d.name)),d);indexMetrics(d)
   }
   await keepPrints(res.data).catch(()=>{issue='Session only. Offline card storage is unavailable.'})
  }
 }catch{issue='Could not reach Scryfall. Saved details are still available.'}
 if(orgEpoch===token&&$('orgNote')){showRows();if(issue)toast(issue)}
}
const matchesText=c=>normalize([c.n,c.s,c.num,c.home,c.page,c.slot].join(' ')).includes(normalize(query));
function showRows(){
 const token=++orgEpoch;
 clearTimeout(orgDelay);selectedCopies.clear();visibleCopies=[];orgMissing=[];
 orgTools();$('orgNote').innerHTML='';
 if(filter==='unowned'){
  $('results').innerHTML='<p>Searching saved cards…</p>';
  orgDelay=setTimeout(()=>searchCatalog(token),160);return
 }
 const counts=new Map();
 if(org.dupes)for(const c of db.cards)counts.set(nameKey(c.n),(counts.get(nameKey(c.n))||0)+1);
 const pool=db.cards.filter(c=>(!active||has(c,active))&&(filter==='all'||(filter==='shared'?c.uses.length>1:filter==='away'?c.loc!==active:c.loc===filter))&&matchesText(c)&&copyMatch(c,org,counts));
 function finish(){
  if(token!==orgEpoch||!$('orgNote'))return;
  coverageNote(pool);
  visibleCopies=pool.filter(c=>metadataMatch(c,orgRefs.get(orgKey(c)),org));
  showPhysical(visibleCopies);
  if(picking)updateSelection()
 }
 if(pool.some(c=>needsData(c,org))){
  $('results').innerHTML='<p>Checking saved details…</p>';
  orgDelay=setTimeout(()=>readOrgData(pool,token).then(finish),80)
 }else finish()
}
function showPhysical(list){
 const groups=groupCards(list);
 $('results').innerHTML=`<div class="spread tools wraps"><span>${copyCount(list.length)} · ${plural(groups.length,'name')}</span>${!picking&&groups.some(c=>c.type==='Unsorted')?btn('Find types','lookupTypes()','gold tiny'):''}${groups.length?foldButton():''}</div>`+
 (groups.length?groupView(groups,g=>{
  if(picking)return bulkRows(g);
  const c=g.copies[0],locations=new Set(g.copies.map(physicalPlace)),where=locations.size===1?physicalPlace(c):locations.size+' locations';
  const tags=g.copies.length===1?copyTags(c):'';
  return `<button class="cardline" onclick="pickCopy('${c.id}')"><span class="qty">${g.copies.length}×</span><span class="namepart">${esc(g.n)}${tags?'<small>'+tags+'</small>':''}</span><span class="where long">${where}</span>${icon('chev',15)}</button>`
 },g=>g.copies.length):empty('No matching cards.'))+
 (picking?'<div class="sticky spread selectBar"><button id="allShown" class="gold" onclick="chooseShown()">Select all</button><button id="editMany" class="primary" onclick="editMany()">Edit selected</button><button class="gold" onclick="togglePicking()">Cancel</button></div>':'')
}
function pickCopy(id){
 const c=card(id),copies=visibleCopies.filter(o=>nameKey(o.n)===nameKey(c.n));
 if(copies.length===1)return detail(copies[0].id);
 modal(esc(c.n),'<p>Choose a matching copy to view its printing and rules.</p>'+copies.map(o=>btn('<span class="long">'+physicalPlace(o)+'<small>'+(copyTags(o)||'Copy')+' · '+o.id.slice(0,6)+'</small></span>',`detail('${o.id}')`,'ghost copyOption')).join(''))
}
// Search the local catalog by printing, counting each unowned name only once.
async function searchCatalog(token){
 const owned=new Set(db.cards.map(c=>nameKey(c.n))),found=new Map(),drafts=new Map();
 const max=200;let older=false;
 for(const c of db.theories.flatMap(d=>d.items)){
  const k=nameKey(c.n);if(!owned.has(k)&&matchesText(c))drafts.set(k,c)
 }
 const wanted=[...drafts.values()];
 await readOrgData(wanted,token);
 if(token!==orgEpoch)return;
 function add(c,d){
  const k=nameKey(c.n);
  if(owned.has(k)||found.has(k))return;
  if(d){
   if((org.keyword&&!d.keywords)||(org.color&&!d.colors&&!d.card_faces?.every(face=>face.colors)))older=true;
   const kinds={nonfoil:'Regular',foil:'Foil',etched:'Etched'},finishes=(d.finishes||[]).map(x=>kinds[x]).filter(Boolean);
   if(org.finish&&!finishes.includes(org.finish))return;
   const f=org.finish||finishes.find(f=>rangeTest(orgPrice({f},d),org.low,org.high))||finishes[0]||'Regular';
   c={n:d.name,s:d.set.toUpperCase(),num:d.collector_number,type:readType(d),f};
   c.price=orgPrice(c,d)
  }else if(org.finish||org.rarity||org.set)return;
  if(matchesText(c)&&metadataMatch(c,d,org))found.set(k,{...c,draft:drafts.has(k),data:d})
 }
 for(const c of wanted){add(c,orgRefs.get(orgKey(c)));if(found.size>=max)break}
 let more=false,problem=false;
 try{
  const conn=await cardStore();let last;
  while(token===orgEpoch&&found.size<max){
   const page=await indexed(conn.transaction('prints').objectStore('prints').getAll(last?IDBKeyRange.lowerBound(last,true):undefined,350));
   if(token!==orgEpoch)return;
   for(const d of page){
    add({n:d.name},d);if(found.size>=max)break
   }
   if(page.length<350)break;
   last=page.at(-1).k
  }
  if(token===orgEpoch&&found.size<max){
   const index=await packedIndex();
   for(const part of index?.pages||[]){
    if(token!==orgEpoch||found.size>=max)break;
    const rows=await packedPage(part);
    for(const d of rows){
     if(index.exact.get(d.k)?.page===part)add({n:d.name},d);
     if(found.size>=max)break
    }
   }
  }
  more=found.size>=max
 }catch{problem=true}
 if(token!==orgEpoch||!$('orgNote'))return;
 coverageNote(wanted);
 catalogResults=[...found.values()].sort((a,b)=>Number(b.draft)-Number(a.draft)||a.n.localeCompare(b.n));
 $('results').innerHTML=`<p class="orgHint">Unowned names from theory decks and this device’s saved catalog. One matching printing per name.${problem?' Local catalog unavailable.':''}${older?' Some older saved cards lack color or keyword details. Refresh the offline catalog for complete results.':''} ${more?'Showing the first 200. Refine your search.':''}</p><div class="spread tools"><span>${plural(catalogResults.length,'match').replace('matchs','matches')}</span>${btn('Manage offline cards','offlinePanel()','gold tiny')}</div>`+
 (catalogResults.length?'<div class="group">'+catalogResults.map((c,i)=>`<button class="cardline" onclick="catalogCard(${i})"><span class="namepart">${esc(c.n)}<small>${c.draft?'<span class="tradeMark">Theory deck</span> · ':''}${esc(cardType(c))}</small></span><span class="where long">${info(c)}</span>${icon('chev',15)}</button>`).join('')+'</div>':empty('No matching unowned cards saved.'))
}
function catalogCard(i){
 const c=catalogResults[i];
 reader(c,'lookup','<strong>Unowned</strong><small>'+info(c)+'</small>',[action('Add to collection',()=>{
  entry(undefined,false,c)
 },'primary')])
}
