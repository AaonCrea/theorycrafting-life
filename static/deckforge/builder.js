'use strict';
const categories=['Creatures','Artifacts','Enchantments','Instants','Sorceries','Planeswalkers','Battles','Lands','Other','Unsorted'];
const nameKey=n=>normalize(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(' // ')[0];
const localTypes=new Map(Object.entries(knownTypes).flatMap(([type,names])=>names.map(n=>[nameKey(n),type])));
const cardType=c=>categories.includes(c.type)&&c.type!=='Unsorted'?c.type:localTypes.get(nameKey(c.n))||'Unsorted';
function readType(data){
 const line=(data.card_faces?.[0]?.type_line||data.type_line||'').split(' — ')[0];
 for(const [term,type] of [['Land','Lands'],['Creature','Creatures'],['Planeswalker','Planeswalkers'],['Battle','Battles'],['Artifact','Artifacts'],['Enchantment','Enchantments'],['Instant','Instants'],['Sorcery','Sorceries']])if(line.includes(term))return type;
 return line?'Other':'Unsorted'
}
function groupCards(cards){
 const map=new Map();
 for(const c of cards){
  const key=nameKey(c.n);
  if(!map.has(key))map.set(key,{n:c.n,type:cardType(c),copies:[]});
  const row=map.get(key);
  if(row.type==='Unsorted')row.type=cardType(c);
  row.copies.push(c)
 }
 return [...map.values()].sort((a,b)=>a.n.localeCompare(b.n))
}
function appendWants(d,items){
 if(d.items.reduce((sum,x)=>sum+x.qty,0)+items.length>500)throw Error('A theory deck can hold up to 500 cards.');
 for(const c of items){
  const old=d.items.find(x=>nameKey(x.n)===nameKey(c.n));
  if(old){old.qty++;continue}
  d.items.push({id:newID(),n:c.n,qty:1,type:cardType(c),price:null})
 }
}
function compare(d,cards){
 const byName=new Map(groupCards(cards).map(g=>[nameKey(g.n),g]));
 const items=d.items.map(c=>{
  const g=byName.get(nameKey(c.n)),pool=(g?.copies||[]).filter(o=>!d.spares||!o.uses.length).sort((a,b)=>Number(a.loc!==binder)-Number(b.loc!==binder));
  const owned=Math.min(c.qty,pool.length),need=c.qty-owned;
  return {...c,type:cardType(c)==='Unsorted'?g?.type||'Unsorted':cardType(c),pool,owned,need,cost:c.price==null?null:Math.round(c.price*100)*need/100}
 }).sort((a,b)=>a.n.localeCompare(b.n));
 const sum=k=>items.reduce((v,c)=>v+c[k],0);
 return {items,total:sum('qty'),need:sum('need'),owned:sum('owned'),cost:sum('cost'),unknown:items.reduce((v,c)=>v+(c.cost==null?c.need:0),0)}
}
function seedTheory(){
 const d={id:newID(),n:'Dragonfire Reforged',cmd:'The Ur-Dragon',colors:'WUBRG',art:0,items:[]};
 const base=sample().cards.filter(c=>has(c,'d0'));
 const swaps=['Roaming Throne','Smothering Tithe','Atsushi, the Blazing Sky',"Teferi's Protection",'Steam Vents','Demonic Tutor'];
 appendWants(d,base.slice(0,94).concat(swaps.map(n=>({n}))));
 return d
}
function initTheory(){
 db.theories??=mode==='sample'?[seedTheory()]:[];
}
let shopping=false,folded=new Set(),busy=false;
const theory=id=>db.theories.find(d=>d.id===id);
const viewTabs=on=>`<div class="viewtabs">${btn('Physical decks', "go('decks')",on?'':'selected')}${btn('Theory decks · '+db.theories.length,"go('theory')",on?'selected':'')}</div>`;
const budget=s=>!s.need?'No purchases needed':s.unknown===s.need?'Unpriced':money(s.cost)+(s.unknown?' + '+s.unknown+' unpriced':'');
function theoryHome(){
 main.innerHTML=heading('My decks',btn(icon('plus')+'New deck','editDeck(null,true)','primary'))+viewTabs(true)+
 '<p class="guide">Build with any card. Your collection stays unchanged.</p>'+
 (db.theories.length?`<div class="grid">${db.theories.map(d=>{
 const s=compare(d,db.cards),open=`go('theory','${d.id}')`;
 return `<article class="tile"><button class="art" onclick="${open}">${deckCover(d)}${mana(d.colors)}<span class="titles"><span class="title ell">${esc(d.n)}</span><span class="commander">${icon('crown',16)}<span class="ell">${esc(d.cmd)}</span></span></span></button><button class="more" aria-label="Manage ${esc(d.n)}" onclick="theoryMenu('${d.id}')">${icon('more',21)}</button><div class="spread foot">${btn(icon('decks',17)+s.total+' / 100 cards',open,'')}${btn(s.need?s.need+' to buy'+(s.unknown<s.need?' · '+money(s.cost)+(s.unknown?'+':''):''):'All owned',`go('theory','${d.id}','shop')`,s.need?'tag':'tag ready')}</div></article>`
 }).join('')}</div>`:empty('Start with a commander or paste a decklist.'+btn('New theory deck','editDeck(null,true)','primary center')));
}
function cloneTheory(id){
 const d=deck(id),copy={...d,id:newID(),n:d.n.slice(0,44)+' · Draft',items:[]};
 appendWants(copy,status(db,id).list);
 const next={...db,theories:[copy,...db.theories]};
 try{localStorage.setItem(key(),JSON.stringify(next))}catch{return err('Not enough storage to copy this deck.')}
 db=next;persist();go('theory',copy.id);toast('Created a separate theory deck')
}
function groupView(items,row,quantity,showCost=false){
 return categories.map(t=>{
 const list=items.filter(c=>c.type===t);
 if(!list.length)return '';
 const count=list.reduce((a,c)=>a+quantity(c),0);
 const total=list.reduce((a,c)=>a+(c.cost||0),0);
 const hasCost=showCost&&list.some(c=>c.cost!=null);
 return `<details class="group" ${folded.has(t)&&!query?'':'open'} ontoggle="rememberFold(this,'${t}')"><summary>${icon('chev',16)}<strong>${t}</strong><span class="tally">${count}</span>${hasCost?'<span class="right gold">'+money(total)+(list.some(c=>c.cost==null)?'+':'')+'</span>':''}</summary>${list.map(row).join('')}</details>`
 }).join('')
}
function rememberFold(el,t){if(!el.isConnected||query)return;if(el.open)folded.delete(t);else folded.add(t);const b=document.querySelector('.fold');if(b)b.textContent=document.querySelector('details.group[open]')?'Collapse all':'Expand all'}
function foldAll(){
 const groups=[...document.querySelectorAll('details.group')],open=!groups.some(el=>el.open);
 groups.forEach(el=>el.open=open);
 document.querySelector(".fold").textContent=open?'Collapse all':'Expand all'
}
const foldButton=()=>btn(folded.size===categories.length?'Expand all':'Collapse all','foldAll()','muted tiny fold');
function theoryMenu(id){
 const d=theory(id);
 modal(esc(d.n),analysisButton(id,true)+btn('Edit theory deck',`editDeck('${id}',true)`)+btn('Import decklist',`importCards('theory','${id}')`)+btn('Export decklist',`exportCards('theory','${id}')`)+btn('Shopping list',`go('theory','${id}','shop')`)+btn('Delete theory deck',`deleteTheory('${id}')`,'danger'))
}
function deleteTheory(id){
 confirmAction('Delete theory deck?','This removes the draft. All physical cards stay where they are.','Delete',()=>{
 db.theories=db.theories.filter(d=>d.id!==id);persist();go('theory')
 },true)
}
function theoryPage(){
 const d=theory(active),s=compare(d,db.cards);
 main.innerHTML=`<div class="spread" style="margin-bottom:16px">${btn('Theory decks',"go('theory')",'gold')}<div class="row">${analysisButton(d.id,true)}${btn(icon('more')+'Manage',`theoryMenu('${d.id}')`,'ghost manageButton')}</div></div>`+
 heading(esc(d.n),btn(icon('plus')+'Add card','editWant()','primary'),meta(esc(d.cmd),s.total+' / 100 cards'))+
 `<div class="estimate"><div class="figures"><div><small>${d.spares?'Available':'Owned'}</small><b>${s.owned}</b></div><div><small>To buy</small><b>${s.need}</b></div><div><small>${s.unknown&&s.unknown<s.need?'Priced subtotal':'Estimated cost'}</small><b class="gold">${!s.need?'$0.00':s.unknown===s.need?'—':money(s.cost)}</b></div></div>
 <div class="track"><i style="width:${s.total?100*s.owned/s.total:0}%"></i></div>
 <div class="spread wraps"><small>${s.unknown?s.unknown+' of '+s.need+' missing cards unpriced':s.need?'All missing cards priced':'All listed cards owned'}</small>${btn(busy?'Looking up…':s.need?'Update prices & types':'Update card types','lookupDraft()','gold tiny')}</div>
 </div>
 <div class="viewtabs">${btn('Decklist · '+s.total,'viewShop(false)',shopping?'':'selected')}${btn('Shopping list · '+s.need,'viewShop(true)',shopping?'selected':'')}</div>
 ${shopping?`<div class="stack tight space"><label class="check"><input type="checkbox" onchange="changePool(this.checked)" ${d.spares?'checked':''}>Only count unassigned copies</label>
 <small>${d.spares?'Ignores cards used by any physical deck.':'Counts all owned copies by name across printings, including other decks.'} Estimates use Scryfall USD prices or your manual amounts. Tax, shipping and unpriced cards are excluded.</small></div>`:''}
 ${shopping?'':`<div class="listStrip">${btn(icon('search',16)+'Find cards','openFinder()','listBtn findDeckCards')}${listControls('theory',d.id)}</div>`}
 <div class="toolbar"><input type="search" id="q" aria-label="Filter cards" value="${esc(query)}" placeholder="Filter by name or type" oninput="query=this.value;draftRows()">
 ${shopping?btn('Export list',`exportDraft('${active}',true)`):''}</div><div id="results"></div>`;
 draftRows()
}
function changePool(checked){theory(active).spares=checked;persist();theoryPage();if(checked&&!busy)lookupDraft(false)}
function viewShop(show){shopping=show;query='';folded.clear();theoryPage()}
function draftRows(){
 const s=compare(theory(active),db.cards),items=s.items.filter(c=>(!shopping||c.need)&&normalize(c.n+' '+c.type).includes(normalize(query)));
 $('results').innerHTML=items.length?`<div class="spread tools"><span>${shopping?'Quantity to buy · line total':'Quantity in deck · ownership'}</span>${foldButton()}</div>`+groupView(items,c=>{
 const amount=shopping?c.need:c.qty;
 const label=shopping?(c.cost===null?'Unpriced':money(c.cost)):c.need?(c.owned?c.owned+' owned · ':'')+c.need+' needed':'Owned';
 const note=shopping?(c.price==null?'Set a price or refresh':money(c.price)+' each'+(c.manual?' · Manual':c.print?' · '+esc(c.print):'')):(nameKey(c.n)===nameKey(theory(active).cmd)?'Commander':'');
 return `<button class="cardline" onclick="wantDetails('${c.id}')"><span class="qty">${amount}×</span><span class="namepart">${esc(c.n)}${note?'<small>'+note+'</small>':''}</span><span class="${c.need?'gold':'price'} end">${label}</span>${icon('chev',15)}</button>`
 },c=>shopping?c.need:c.qty,shopping):empty(query?'No matches.':shopping?'You own every card on this list.':'Add a card or paste a list.')
}
function exportDraft(id,shop){
 const d=theory(id),s=compare(d,db.cards);
 const lines=categories.flatMap(t=>{
 const items=s.items.filter(c=>c.type===t&&(!shop||c.need));
 return items.length?['// '+t,...items.map(c=>(shop?c.need:c.qty)+' '+c.n+(shop?' — '+(c.cost==null?'Unpriced':money(c.cost)+' ('+money(c.price)+' each)'):'')),'']:[]
 });
 if(shop)lines.push('Estimated subtotal: '+budget(s),'Excludes shipping, tax and unpriced cards.');
 const value=lines.join('\n');
 modal(shop?'Shopping list':'Theory decklist',`<textarea readonly rows="12" onclick="this.select()">${esc(value)}</textarea><button class="primary">Download text</button>`,()=>download(d.n+(shop?' - Shopping':'')+'.txt',value,'text/plain'))
}

const typeOptions=type=>`<label>Card type<select name="kind">${categories.map(t=>`<option ${type===t?'selected':''}>${t}</option>`).join('')}</select></label>`;
function editWant(id){
 const d=theory(active),c=d.items.find(o=>o.id===id),line=compare(d,db.cards).items.find(o=>o.id===id);
 const isCommander=c&&nameKey(c.n)===nameKey(d.cmd);
 modal(c?esc(c.n):'Add to theory deck',`
 ${!c?`<label>Card name<input name="n" id="wantname" oninput="$('suggest').replaceChildren();this.form.elements.kind.value='Unsorted'" required maxlength="140" placeholder="Search any card" autocomplete="off"></label>${btn(icon('search')+'Search Scryfall','findNames()')}<div id="suggest" class="stack tight"></div>`:`${btn('Card details',`wantDetails('${id}')`,'gold')}<p>${line.owned} of ${line.qty} owned${line.pool.length?' · '+[...new Set(line.pool.map(o=>nameOf(o.loc)))].join(', '):''}</p>`}
 <div class="split"><label>Quantity<input type="number" min="1" max="500" required name="qty" value="${c?.qty||1}"></label>${typeOptions(line?.type||'Unsorted')}</div>
 <label>Manual price per card (USD)<input type="number" min="0" max="1000000" step=".01" name="price" placeholder="Use Scryfall estimate" value="${c?.manual?c.price:''}"></label>
 <small>${c?.date&&!c.manual&&c.price!=null?'Scryfall · '+money(c.price)+' · '+esc(c.print)+' · '+new Date(c.date).toLocaleDateString():c?'Clear a manual amount to look up a price.':'Enter any card name. DeckForge will look up missing prices and types on Scryfall.'}</small>
 <button class="primary">${c?'Save changes':'Add card'}</button>
 ${line?.need?btn('Record a purchase','acquire(\''+id+'\')'):''}
 ${c&&!isCommander?btn('Remove from draft',`removeWant('${id}')`,'danger'):''}`,f=>{
 const n=c?c.n:f.get('n').trim(),q=Number(f.get('qty')),v=f.get('price'),type=f.get('kind');
 if(!nameKey(n))return err('Enter a card name.');
 const old=c||d.items.find(o=>nameKey(o.n)===nameKey(n));
 if(compare(d,db.cards).total+q-(c?c.qty:0)>500)return err('Maximum 500 cards per deck.');
 const item=old||{id:newID(),n,qty:0,price:null};
 item.qty=c?q:item.qty+q;
 if(c||type!=='Unsorted'||!old)item.type=type==='Unsorted'?cardType({n}):type;
 if(v!==''){item.price=Number(v);item.manual=true;item.print='';item.date=null}
 else if(c&&item.manual){item.manual=false;item.price=null}
 if(!old)d.items.push(item);
 folded.clear();query='';if(!c)shopping=false;
 done(c?'Saved':'Added to theory deck');
 if(item.price==null||cardType(item)==='Unsorted')lookupDraft(false,item.id)
 })
}
async function findNames(){
 const input=$('wantname'),target=$('suggest'),term=input.value.trim();
 if(term.length<2)return err('Type at least two characters.');
 target.textContent='Searching…';err('');
 try{
 const res=await requestCard('autocomplete?q='+encodeURIComponent(term));
 const names=(res?.data||[]).slice(0,10);
 if(input.value.trim()!==term)return;
 const exact=names.find(n=>nameKey(n)===nameKey(term));
 if(exact){input.value=exact;previewWant(exact);return}
 if(!names.length){target.textContent='No match. You can still enter a name manually.';return}
 target.replaceChildren(...names.map(n=>{
 const b=document.createElement('button');b.type='button';b.className='suggestion';b.textContent=n;b.onclick=()=>{input.value=n;previewWant(n)};return b
 }))
 }catch{target.textContent='Search unavailable. You can enter a name manually.'}
}
function removeWant(id){
 const d=theory(active);d.items=d.items.filter(o=>o.id!==id);done('Removed from theory deck')
}
function acquire(id){
 const item=compare(theory(active),db.cards).items.find(c=>c.id===id);
 modal('Record a purchase',`<p>Add physical copies of ${esc(item.n)} to your binder. You can enter printing details in Collection.</p><label>Copies acquired<input type="number" min="1" max="${item.need}" value="${item.need}" name="qty" required></label>${storageFields()}<button class="primary">Add to binder</button>`,f=>{
 const data={type:item.type};applyStorage([data],f);
 for(let i=0;i<Number(f.get('qty'));i++)db.cards.push({...newCopy(item.n),...data});
 done('Binder and shopping list updated')
 })
}
async function lookupDraft(force=true,id){
 const d=theory(active);
 if(!d)return;
 const wanted=compare(d,db.cards).items.filter(c=>id?c.id===id:(c.type==='Unsorted'||(!c.manual&&c.need&&(force||c.price==null))));
 await fetchDetails(wanted,d)
}
function lookupTypes(){
 const entries=db.cards.filter(c=>(!active||has(c,active))&&cardType(c)==='Unsorted');
 fetchDetails(entries,null)
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function fetchDetails(entries,d){
 if(busy){toast('Lookup in progress. Refresh again when it finishes.');return}
 const owner=db,byKey=new Map(entries.map(c=>[nameKey(c.n),c.n])),names=[...byKey.values()];
 if(!names.length)return;
 busy=true;
 if(d&&active===d.id&&!study)theoryPage();
 const found=new Set(),alternate=new Set();
 function applyData(data){
 rememberPrint(data,true);
 const key=nameKey(data.name);if(!byKey.has(key))return;
 found.add(key);
 const price=data.prices?.usd??data.prices?.usd_foil??data.prices?.usd_etched;
 const type=readType(data);
 if(d&&price==null)alternate.add(data.name);
 for(const c of d?d.items:owner.cards){
 if(nameKey(c.n)!==key)continue;
 if(cardType(c)==='Unsorted')c.type=type;
 if(d&&!c.manual&&price!=null){
 c.price=price!=null&&Number.isFinite(Number(price))?Number(price):null;
 c.print=(data.set||'').toUpperCase()+' #'+data.collector_number+(data.prices?.usd==null?(data.prices?.usd_foil!=null?' foil':' etched'):'');
 c.date=data.savedDate||Date.now()
 }
 }
 }
 const call=(path,options={})=>requestCard(path,{...options,headers:options.body?{'Content-Type':'application/json'}:{}});
 let partial=false;
 try{
 for(let pos=0;pos<names.length&&owner===db;pos+=75){
 const batch=names.slice(pos,pos+75);
 if(batch.length<=8){
 for(const name of batch){
 if(owner!==db)break;
 const data=await call('named?exact='+encodeURIComponent(name));if(data)applyData(data);
 }
 }else{
 const result=await call('collection',{method:'POST',body:JSON.stringify({identifiers:batch.map(name=>({name}))})});
 for(const data of result?.data||[])applyData(data)
 }
 }
 if(d&&owner===db&&alternate.size){
 const fallback=[...alternate].filter(n=>!n.includes('"'));
 for(let i=0;i<fallback.length&&owner===db;i+=8){
 const q='('+fallback.slice(i,i+8).map(n=>'!"'+n+'"').join(' or ')+') game:paper usd>0';
 const other=await call('search?unique=cards&order=usd&dir=asc&q='+encodeURIComponent(q));
 for(const data of other?.data||[])if(alternate.has(data.name))applyData(data)
 }
 }
 }catch{partial=true}
 finally{
 busy=false;
 if(owner===db){
 persist();
 if(!d&&['collection','decks'].includes(tab)&&$('results'))showRows();
 if(tab==='theory')render();
 const missed=names.length-found.size;
 toast(useLocal()?'Using saved references. Connect to refresh prices.':partial?'Scryfall unavailable. Saved prices kept. You can enter estimates by hand.':missed?missed+' names unmatched. Check spelling or add details manually.':'Card details updated')
 }
 }
}
function validateTheory(theories,isID,str){
 if(!Array.isArray(theories))throw Error();
 const seen=new Set();
 for(const d of theories){
 if(!isID(d.id)||seen.has(d.id)||!str(d.n)||!str(d.cmd)||!str(d.colors,5)||!/^[WUBRG]*$/.test(d.colors)||![0,1,2,3].includes(d.art)||!Array.isArray(d.items))throw Error();
 seen.add(d.id);let qty=0;const keys=new Set();
 for(const c of d.items){
 if(!isID(c.id)||seen.has(c.id)||!str(c.n)||!c.n||keys.has(nameKey(c.n))||!Number.isInteger(c.qty)||c.qty<1||!categories.includes(c.type)||(c.price!=null&&(!Number.isFinite(c.price)||c.price<0)))throw Error();
 qty+=c.qty;seen.add(c.id);keys.add(nameKey(c.n))
 }
 if(qty>500)throw Error()
 }
}
