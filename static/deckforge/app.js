'use strict';
const $=id=>document.getElementById(id);
const paths={
 listIn:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',listOut:'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5',
 tune:'M4 6h5m4 0h7M4 12h11m4 0h1M4 18h2m4 0h10M9 4h4v4H9zM15 10h4v4h-4zM6 16h4v4H6z',
 play:'M6 4l14 8-14 8z',
 poison:'M9 3h6m-5 0v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3M7 14h10',
 swords:'M4 3h3l12 13-3 3L4 6zM14 20l6-6m-2 4 3 3M14 7l3-4h3v3l-4 4M3 21l7-7M4 14l6 6',
 undo:'M9 5L3 11l6 6M3 11h10c5 0 8 3 8 8',
 flip:'M3 8h18l-4-4M21 16H3l4 4',
 dice:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M8 8h.8M15 8h.8M12 12h.8M8 16h.8M15 16h.8',
 expand:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
 camera:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1 M16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 photo:'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1 M3 17l6-6 5 5 3-3 4 4 M16 8h.01',
 chart:'M3 3v18h18 M7 16v-5 M12 16V5 M17 16V8',
 decks:'M7 4h12a2 2 0 0 1 2 2v14H7z M3 18V3l12-2 M14 8l3 4-3 4-3-4z',
 cards:'M3 4l4-1m-5 5 2 11m4-14 11-2 3 16-12 2z',
 collection:'M3 3h7v8H3z M14 3h7v8h-7z M3 15h7v6H3z M14 15h7v6h-7z',
 swap:'M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4',
 settings:'M9 4l1-2h4l1 2 2 1 2-.3 2 3.5-1.4 2v3.5l1.4 2-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.4-2v-3.5L3 8.2l2-3.5 2 .3Z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 check:'M4 12l5 5L20 6',ready:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
 plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19 19 5',chev:'m9 6 6 6-6 6',
 crown:'m3 6 5 5 4-7 4 7 5-5-2 12H5zM6 21h12',
 more:'M5 12h.1M12 12h.1M19 12h.1',
 box:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
 shared:'M10 8l3-3a5 5 0 1 1 7 7l-3 3M14 16l-3 3a5 5 0 1 1-7-7l3-3M8 16l8-8',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 history:'M3 5v6h6M3 11a9 9 0 1 1 2 7M12 7v5l3 2',edit:'m15 5 4 4M4 16 17 3l4 4L8 20l-5 1z',
 W:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
 U:'M13 2C11 9 4 11 6 17c3 8 16 3 11-6z',
 B:'M8 17c-8-2-5-14 4-14s12 12 4 14v4H8ZM8 12h1m6 0h1m-4 5v3',
 G:'M12 21V11m0 5-4-4m4 4 4-5M8 21h8M7 16a5 5 0 0 1 0-10 5 5 0 0 1 10 0 5 5 0 0 1 0 10',
 R:'M12 2c2 8-4 8-5 11L5 9C-1 23 21 26 20 12l-3 3c2-6-3-8-5-13Z'
};
const icon=(k,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" fill="${'RU'.includes(k)?'currentColor':'none'}" stroke-width="${k==='more'?3.8:'WUBRG'.includes(k)?2.2:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const colors={W:'#fff2ca',U:'#8ccff5',B:'#c1b5c5',R:'#ff8c6b',G:'#8bd59a'};
const mana=s=>`<span class="mana" aria-label="Color identity ${s}">${[...s].map(k=>`<span style="background:${colors[k]}">${icon(k,16)}</span>`).join('')}</span>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const plural=(n,noun)=>n+' '+noun+(n===1?'':'s'), money=v=>'$'+Number(v).toFixed(2);
const dialog=$('dialog'), main=$('main');
let mode='sample',db,tab='decks',active='',filter='all',query='',limit=40,targets=[],checks=new Set(),timer,storageOK=true;
const key=()=> 'deckforge.v1.'+mode;
try{mode=localStorage.getItem('deckforge.mode')==='mine'?'mine':'sample'}catch{storageOK=false}
function loadDB(){
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key()))}catch{storageOK=false}
 db=saved||(mode==='sample'?sample():{decks:[],cards:[],history:[]});initTheory();
}
loadDB();
function persist(){
 try{localStorage.setItem(key(),JSON.stringify(db));localStorage.setItem('deckforge.mode',mode);storageOK=true}catch{storageOK=false}
}
function toast(t){clearTimeout(timer);$('toast').textContent=t;timer=setTimeout(()=>$('toast').textContent='',3200)}
const deck=id=>db.decks.find(d=>d.id===id), card=id=>db.cards.find(c=>c.id===id), nameOf=id=>esc(deck(id)?.n||'Binder');
const btn=(label,fn,cls='ghost')=>`<button type="button" class="${cls}" onclick="${fn}">${label}</button>`;
const meta=(...parts)=>`<div class="meta">${parts.join('<i></i>')}</div>`;
const heading=(title,action='',sub='')=>`<div class="spread"><h1 class="long">${title}</h1>${action}</div>${sub}`;
const empty=t=>`<div class="empty space">${t}</div>`;
const err=t=>{if($('error'))$('error').textContent=t;else toast(t)};
function modal(title,body,submit){
 dialog.classList.remove('reader');
 dialog.innerHTML=`<div class="spread modalhead"><h2>${title}</h2><button type="button" aria-label="Close" class="icon" onclick="dialog.close()">${icon('close')}</button></div><form id="form" class="inside stack">${body}<div role="alert" class="error" id="error"></div></form>`;
 $('form').onsubmit=e=>{e.preventDefault();try{submit?.(new FormData(e.target))}catch(ex){err(ex.message)}};
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
dialog.addEventListener('click',e=>{if(e.target===dialog&&e.target.getBoundingClientRect().top>e.clientY)dialog.close()});
function confirmAction(title,desc,label,fn,danger=false){
 modal(title,`<p>${desc}</p><div class="split">${btn('Cancel','dialog.close()')}<button class="${danger?'danger':'primary'}">${label}</button></div>`,fn)
}
function done(msg){dialog.close();persist();checks.clear();render();toast(msg)}
function go(t,id='',f='all'){
 resetOrg();dialog.close();study=null;shopping=f==='shop';folded.clear();tab=t;active=id;query='';filter=f;limit=40;targets=id&&t==='swap'?[id]:[];checks.clear();render();window.scrollTo(0,0);if(t==='theory'&&theory(id)&&!busy)lookupDraft(false)
}
function render(){
 $('nav').innerHTML=[['decks','Decks'],['collection','Collection'],['swap','Swaps'],['play','Play']].map(([id,label])=>btn(icon(id,20)+label,`go('${id}')`,(tab==='theory'?'decks':tab)===id?'active':'')).join('');
 $('lookupButton').innerHTML=icon('search',22);
 $('settings').innerHTML=icon('settings',22);
 $('mode').className=mode==='sample'?'sampleMode':'mineMode';
 $('mode').innerHTML=icon('box',15)+(mode==='sample'?'Sample data':'My cards');
 if(tab!=='play'&&document.body.classList.contains('tableMode')){document.body.classList.remove('tableMode');syncTableLock()}
 if(tab==='play')showPlay();else if(study)showAnalysis();else if(tab==='theory'){if(theory(active))theoryPage();else theoryHome()}else if(tab==='decks'&&!deck(active))home();else if(tab==='swap')planner();else collection();
 if(!storageOK)main.insertAdjacentHTML('afterbegin','<p class="hint warn">Browser storage is unavailable. Export a backup before leaving this page.</p>');
}
function welcome(){
 if(mode!=='sample')return '';
 try{if(localStorage.getItem('deckforge.hideDemo')==='1')return ''}catch{}
 return `<aside class="welcomeBar">${icon('box',23)}<div><b>Exploring sample decks</b><small>Your own cards stay separate on this device.</small></div>${btn('Use my collection '+icon('chev',16),'changeMode()','gold')}<button class="icon" aria-label="Dismiss sample guide" onclick="hideDemo(this)">${icon('close',16)}</button></aside>`
}
function hideDemo(el){
 try{localStorage.setItem('deckforge.hideDemo','1')}catch{}
 el.closest('aside').remove()
}
function optionRow(symbol,title,sub,handler,arrow=false){
 return btn(icon(symbol,22)+'<span>'+title+'<small>'+sub+'</small></span>'+(arrow?icon('chev',17):''),handler,'')
}
function firstDeck(){
 return `<section class="firstDeck"><h2>Start your collection</h2><p>Bring in a decklist, scan your cards, or try a build before buying.</p><div class="quickStart">
 ${optionRow('decks','Build a deck','Choose a commander or paste a list.','editDeck(null,false)')}
 ${optionRow('camera','Scan cards','Add one card or a whole stack.',"go('collection');openScan()")}
 ${optionRow('cards','Plan a theory deck','Use any card and price what’s missing.','editDeck(null,true)')}</div>
 <div class="spread wraps space">${btn('Restore a backup','backupPanel()','gold') }${btn('Set up offline access','offlinePanel()','gold')}</div></section>`
}
function home(){
 const all=db.decks.map(d=>status(db,d.id)),shared=db.cards.filter(c=>c.uses.length>1);
 main.innerHTML=heading('My decks',btn(icon('plus',20)+'New deck','editDeck()','primary'),meta(plural(db.decks.length,'deck'),all.filter(s=>s.full).length+' assembled',plural(shared.length,'shared card')))+welcome()+viewTabs(false)+
 (db.decks.length?`<div class="grid">${db.decks.map((d,i)=>{
 const st=all[i], open=`go('decks','${d.id}')`,action=st.need.length?`go('swap','${d.id}')`:open;
 return `<article class="tile"><button class="art" onclick="${open}">${deckCover(d)}${mana(d.colors)}<span class="titles"><span class="title ell">${esc(d.n)}</span><span class="commander">${icon('crown',16)}<span class="ell">${esc(d.cmd)}</span></span></span></button>
 <button class="more" aria-label="Manage ${esc(d.n)}" onclick="deckMenu('${d.id}')">${icon('more',21)}</button>
 <div class="spread foot">${btn(icon('decks',17)+st.count+' / 100 cards',open,'')}${btn(st.need.length?icon('swap',16)+plural(st.need.length,'swap')+' needed':st.full?icon('ready',16)+'Assembled':st.count>100?'Over 100':'In progress',action,'tag'+(st.full?' ready':''))}</div></article>`
 }).join('')}</div>`:firstDeck())+
 (shared.length?`<div class="spread section"><h2>Shared cards</h2>${btn('View all ('+shared.length+')',"go('collection','','shared')",'gold')}</div>${rows(shared.slice(0,4))}`:'');
}
function imageFor(c){
 const k=['Sol Ring','Arcane Signet','Rhystic Study','Lightning Greaves','Cyclonic Rift','Command Tower'].indexOf(c.n);
 return c.image||'item'+(k>=0?k:6+(c.n.charCodeAt(0)||0)%3)+'.webp';
}
const thumb=c=>`<img class="thumb" loading="lazy" alt="" src="${esc(imageFor(c))}" onerror="this.onerror=null;this.src='item8.webp'">`;
const info=c=>[c.s?esc(c.s)+' #'+esc(c.num):'',c.f==='Regular'?'':c.f,c.price!=null?money(c.price):''].filter(Boolean).join(' · ');
const mini=id=>deck(id)?deckCover(deck(id),'mini'):icon('box');
function rows(list){
 return '<div class="table">'+list.map(c=>`<button onclick="detail('${c.id}')"><span class="row">${thumb(c)}<span class="shrink"><span class="ell" style="display:block">${esc(c.n)}</span><small class="ell">${info(c)||'Printing unspecified'}<span class="mobileonly"> · ${physicalPlace(c)}</span></small></span></span>
 <span class="row location">${mini(c.loc)}<span class="ell">${physicalPlace(c)}</span></span><span class="row shared">${icon('shared',16)}${plural(c.uses.length,'deck')}</span>${icon('chev',17)}</button>`).join('')+'</div>'
}
function collection(){
 const d=deck(active),st=d&&status(db,d.id),priced=db.cards.filter(c=>c.price!=null);
 const add=`<div class="scanActions">${btn(icon('plus')+'Add card','entry()')}${btn(icon('camera')+'Scan','openScan()','primary')}</div>`;
 main.innerHTML=(d?`<div class="spread" style="margin-bottom:18px">${btn('My decks',"go('decks')",'gold')}<div class="row">${analysisButton(d.id,false)}${btn(icon('more')+'Manage',`deckMenu('${d.id}')`,'ghost manageButton')}</div></div>`:'')+
 heading(d?esc(d.n):'Collection',add,d?meta(esc(d.cmd),st.count+' in deck',st.list.length+' listed'):meta(plural(db.cards.length,'copy').replace('copys','copies'),plural(db.cards.filter(c=>c.uses.length>1).length,'shared card'),priced.length?money(priced.reduce((n,c)=>n+Number(c.price),0))+' · '+priced.length+' priced':'No prices saved'))+
 (d&&st.need.length?`<div class="hint warn spread space"><strong>${plural(st.need.length,'swap')} needed</strong>${btn('Plan swaps',`go('swap','${d.id}')`,'primary')}</div>`:'')+
 `<div class="listStrip">${btn(icon('search',16)+'Find cards','openFinder()','listBtn findDeckCards')}${listControls(d?'physical':'owned',d?.id)}</div>
 <div class="toolbar"><input type="search" aria-label="Find a card"  id="q" value="${esc(query)}" placeholder="Search cards" title="Search by name, set, number or location" oninput="query=this.value;limit=40;showRows()"><select aria-label="Filter cards" id="filter" onchange="scopeChange(this.value)">${[['all','All owned'],['shared','Shared cards'],...(d?[['away','Needs swap']]:[['unowned','Unowned · saved'],[binder,'In storage'],...db.decks.map(d=>[d.id,d.n])])].map(([id,n])=>`<option value="${id}" ${filter===id?'selected':''}>${esc(n)}</option>`).join('')}</select></div>
 <div id="orgBar"></div><div id="orgNote" role="status"></div><div id="results"></div>`;
 showRows();
}
function deckMenu(id){
 const d=deck(id);
 modal(esc(d.n),analysisButton(id,false)+btn('Copy to theory deck',`cloneTheory('${id}')`,'primary')+btn('Open decklist',`go('decks','${id}')`)+btn('Plan swaps',`go('swap','${id}')`)+btn('Edit deck',`editDeck('${id}')`)+btn('Import decklist',`importCards('physical','${id}')`)+btn('Export decklist',`exportCards('physical','${id}')`)+btn('Delete deck',`removeDeck('${id}')`,'danger'))
}
function removeDeck(id){
 confirmAction('Delete deck?','Copies currently in this deck will return to storage. Other decklists will stay intact.','Delete deck',()=>{
 db.decks=db.decks.filter(d=>d.id!==id);db.history=[];
 for(const c of db.cards){if(c.loc===id)c.loc=binder;c.uses=c.uses.filter(i=>i!==id)}
 persist();go('decks');toast('Deck removed. Cards retained.')
 },true)
}
function editDeck(id,draft=tab==='theory'){
 const d=draft?theory(id):deck(id);
 modal(d?(draft?'Edit theory deck':'Edit deck'):'New deck',`
 ${d?'':`<div class="viewtabs compact">${btn('Physical deck','editDeck(null,false)',draft?'':'selected')}${btn('Theory deck','editDeck(null,true)',draft?'selected':'')}</div><p>${draft?'Plan with any card, including ones you don’t own. Prices and types come from Scryfall.':'This creates physical copies. Choose Theory deck to plan before buying.'}</p>`}
 <label>Deck name<input name="n" required maxlength="55" placeholder="Deck name" value="${esc(d?.n)}"></label>
 <label>Commander<input name="cmd" required maxlength="110" placeholder="Commander name" value="${esc(d?.cmd)}"></label>
 ${d&&!draft?'<small>Changing the commander label leaves your decklist unchanged. Edit the card separately.</small>':''}
 <label>Color identity</label><div class="row wraps">${Object.keys(colors).map(k=>`<label class="check"><input type="checkbox" name="mana" value="${k}" ${d?.colors.includes(k)?'checked':''}>${mana(k)}</label>`).join('')}</div>
 ${coverEditor(d)}
 ${d?'':listPicker(true)+(draft?'':`<label class="check"><input type="checkbox" name="reuse" checked>Use owned copies first</label><small>Missing cards become new physical copies. Choose Theory deck to plan without adding to your collection.</small>`)+'<small>The commander is added if missing.</small>'}
  <button class="primary">${d?'Save changes':draft?'Review theory deck':'Review deck'}</button>`,f=>{
 const n=f.get('n').trim(),cmd=f.get('cmd').trim();
 if(!n||!cmd)return err('Enter a name and commander.');
 if((draft?db.theories:db.decks).some(x=>x.id!==id&&normalize(x.n)===normalize(n))||normalize(n)==='binder')return err('Choose a unique deck name.');
 const data={n,cmd,art:Number(f.get('art')),colors:f.getAll('mana').join(''),...coverSettings(f,$('form'))};
 if(d){
 const updated=structuredClone(d);
 if(draft&&nameKey(d.cmd)!==nameKey(cmd)){
 const prev=updated.items.find(o=>nameKey(o.n)===nameKey(d.cmd));
 if(prev){prev.qty--;updated.items=updated.items.filter(o=>o.qty)}
 if(!updated.items.some(o=>nameKey(o.n)===nameKey(cmd)))appendWants(updated,[newCopy(cmd)])
 }
 Object.assign(updated,data);
 const group=draft?'theories':'decks';
 const next={...db,[group]:db[group].map(item=>item===d?updated:item)};
 try{localStorage.setItem(key(),JSON.stringify(next))}catch{return err('Not enough storage to save this change. The original deck is unchanged.')}
 db=next;done('Deck saved');if(draft&&active===d.id)lookupDraft(false);return}
 reviewList(f,{kind:draft?'theory':'physical',create:data})
 });wireDeckCover(d)
}

function planner(){
 targets=targets.filter(id=>deck(id));
 const {conflicts,moves}=plan(db,targets);
 main.innerHTML=heading('Swap planner',btn(icon('history')+'History','showHistory()','ghost'),'<p class="space">Choose the decks you want to bring together.</p>')+
 (db.decks.length?`<div class="split mobile space">${db.decks.map(d=>`<button class="choice ${targets.includes(d.id)?'picked':''}" aria-pressed="${targets.includes(d.id)}" onclick="toggleDeck('${d.id}')">${deckCover(d)}<span class="shrink"><span class="ell" style="display:block">${esc(d.n)}</span><small>${status(db,d.id).count} / 100 cards in place</small></span><span class="sel">${icon(targets.includes(d.id)?'ready':'plus')}</span></button>`).join('')}</div>`:empty('Create a deck to plan a swap.'+btn('New deck','editDeck()','primary center')));
 if(!targets.length)return;
 const short=targets.filter(id=>status(db,id).list.length!==100);
 if(short.length)main.innerHTML+='<p class="hint warn space">'+short.map(id=>nameOf(id)+' lists '+plural(status(db,id).list.length,'card')).join(' · ')+'. Swaps only cover listed cards.</p>';
 if(conflicts.length)main.innerHTML+=`<div class="section"><h2>${plural(conflicts.length,'conflict')}</h2><p class="space">These decks need the same physical copy. Tap a card to assign a spare from your binder. If you own another copy, add it first, then tap the conflict again.</p></div><div class="stack tight">${conflicts.map(c=>`<button class="choice" onclick="manageCopy('${c.id}')">${thumb(c)}<span class="shrink long">${esc(c.n)}<small>${targets.filter(id=>has(c,id)).map(nameOf).join(' · ')}</small></span><span class="sel gold">Resolve</span></button>`).join('')}</div>`;
 if(!moves.length){
 main.innerHTML+=empty(conflicts.length?'All nonconflicting cards are in place.':short.length?'All listed cards are in place.':'All 100 cards are in place for each selected deck.');return;
 }
 main.innerHTML+=`<div class="spread section"><h2>${plural(moves.length,'card')} to move</h2>${btn('Select all','selectMoves()','gold')}</div><p>Check each card as you move it. Taking a card from a deck leaves that deck short.</p>`;
 for(const from of new Set(moves.map(m=>m.from))){
 main.innerHTML+=`<div class="space stack tight"><h3 class="row">${mini(from)}From ${from===binder?'storage':nameOf(from)}</h3><div class="box">${moves.filter(m=>m.from===from).map(m=>{
 const c=card(m.id);
 return `<div class="spread"><label class="check"><input type="checkbox" value="${c.id}" ${checks.has(c.id)?'checked':''} onchange="checkMove(this)">${thumb(c)}<span class="long">${esc(c.n)} <small>${copyTags(c)}${c.loc===binder&&address(c)?' · '+physicalPlace(c):''}</small><small class="gold">Put in ${m.to===binder?esc(address(c)||'Binder'):nameOf(m.to)} · Copy ${c.id.slice(0,6)}</small></span></label><button type="button" class="icon" aria-label="Read ${esc(c.n)}" onclick="detail('${c.id}')">${icon('search')}</button></div>`
 }).join('')}</div></div>`
 }
 main.innerHTML+='<div class="sticky space spread"><span id="progress"></span><button class="primary" id="commit" onclick="commitMoves()">Confirm moves</button></div>';progress();
}
function progress(){
 const total=plan(db,targets).moves.length;
 $('progress').textContent=checks.size+' of '+total+' checked';$('commit').disabled=!checks.size;
}
function toggleDeck(id){if(targets.includes(id))targets=targets.filter(v=>v!==id);else targets.push(id);checks.clear();planner()}
function selectMoves(){checks=new Set(plan(db,targets).moves.map(m=>m.id));planner()}
function checkMove(el){if(el.checked)checks.add(el.value);else checks.delete(el.value);progress()}
function commitMoves(){
 const moves=plan(db,targets).moves.filter(m=>checks.has(m.id));
 if(!moves.length)return;
 move(db,moves);done(plural(moves.length,'move')+' saved. Undo in History.')
}
function showHistory(){
 modal('Swap history',db.history.map((h,i)=>`<div class="hint stack tight"><b>${new Date(h.time).toLocaleString()}</b>${h.moves.map(m=>`<span class="long">${esc(card(m.id)?.n||'Removed card')}<small>${nameOf(m.from)} to ${nameOf(m.to)}</small></span>`).join('')}${!i?btn('Undo last swap','undoMove()'):''}</div>`).join('')||'<p>No swaps recorded yet.</p>')
}
function undoMove(){
 confirmAction('Return these cards?','Put the cards back in their previous locations before confirming.','Confirm return',()=>{
 move(db,db.history[0].moves.map(m=>({id:m.id,from:m.to,to:m.from})),false);
 db.history.shift();done('Previous locations restored')
 })
}
function manageCopy(id){
 const c=card(id),spare=db.cards.find(o=>o.id!==id&&normalize(o.n)===normalize(c.n)&&!o.uses.length);
 modal(esc(c.n),`${btn('Card details',`detail('${id}')`,'gold')}<div class="row"><span>${info(c)||'Printing unspecified'}<small>Copy ${id.slice(0,6)} · In ${physicalPlace(c)}</small></span></div>
 ${c.price!=null?'<small>Scryfall USD estimate saved '+new Date(c.date).toLocaleDateString()+'</small>':''}
 ${c.image?`<img class="lookupArt" alt="Card printing" src="${esc(c.image)}">`:''}
 ${typeOptions(cardType(c))}<h3>Decklists</h3><p>Check every deck that uses this physical copy. It can be in one place at a time.</p>
 ${db.decks.map(d=>`<label class="check"><input type="checkbox" name="uses" value="${d.id}" ${has(c,d.id)?'checked':''} onchange="refreshLocations()">${mini(d.id)}<span class="ell">${esc(d.n)}</span></label>`).join('')}
 <label>Current location<select id="loc" name="loc"></select></label>
 ${storageFields(c,false,true)}
 <button class="primary">Save copy</button>
 ${c.uses.length>1&&spare?btn('Assign a spare copy',`splitCopy('${id}')`) :''}
 ${btn('Edit printing or look up price',`entry('${id}')`)}
 ${btn('Add another copy',`entry('${id}',true)`)}
 ${btn('Remove copy',`deleteCopy('${id}')`,'danger')}`,f=>{
 const loc=f.get('loc'),uses=f.getAll('uses'),changed=c.uses.slice().sort().join()!==uses.slice().sort().join();
 applyStorage([c],f);c.uses=uses;c.type=f.get('kind');
 if(loc!==c.loc)move(db,[{id,from:c.loc,to:loc}],!changed);
 if(changed)db.history=[];
 done('Copy saved')
 });
 refreshLocations(c.loc)
}
function refreshLocations(preferred){
 const loc=$('loc'),old=preferred||loc.value;
 loc.innerHTML='<option value="binder">Storage (home)</option>'+new FormData($('form')).getAll('uses').map(id=>`<option value="${id}" ${id===old?'selected':''}>${nameOf(id)}</option>`).join('')
}
function splitCopy(id){
 const c=card(id),spares=db.cards.filter(o=>o.id!==id&&normalize(o.n)===normalize(c.n)&&!o.uses.length);
 modal('Assign a spare',`<label>Replace ${esc(c.n)} in<select name="d">${c.uses.filter(i=>i!==c.loc).map(i=>`<option value="${i}">${nameOf(i)}</option>`).join('')}</select></label>
 <label>Available copies<select name="copy">${spares.map(o=>`<option value="${o.id}">${copyTags(o)||'Unspecified'} · ${physicalPlace(o)} · ${o.id.slice(0,6)}</option>`).join('')}</select></label><p>This changes the decklist. The spare stays in storage until moved.</p><button class="primary">Assign copy</button>`,f=>{
 const i=f.get('d');c.uses=c.uses.filter(k=>k!==i);card(f.get('copy')).uses.push(i);db.history=[];done('Spare assigned')
 })
}
function deleteCopy(id){
 confirmAction('Remove physical copy?','This removes '+esc(card(id).n)+' from the collection and every decklist that uses this copy.','Remove',()=>{db.cards=db.cards.filter(c=>c.id!==id);db.history=[];done('Copy removed')},true)
}


let lastLookup=0;
function entry(id,duplicate=false,preset=null){
 const c=preset||card(id),editing=!preset&&c&&!duplicate,d=deck(active);
 let fetched=preset?.data?{...preset,full:preset.data,date:preset.data.savedDate||Date.now(),rates:{Regular:preset.data.prices?.usd,Foil:preset.data.prices?.usd_foil,Etched:preset.data.prices?.usd_etched}}:c?.image||c?.date?{...c}:null;
 modal(editing?'Edit printing':duplicate?'Another copy':'Add card',`
 <div class="split"><label>Set code<input id="setcode" name="s" maxlength="8" placeholder="CMM" value="${esc(c?.s)}" autocapitalize="characters"></label><label>Collector number<input id="num" name="num" maxlength="16" placeholder="410" value="${esc(c?.num)}"></label></div>
 <label>Card name<input id="cardName" maxlength="140" name="n" placeholder="Sol Ring" value="${esc(c?.n)}" required></label>
 ${btn(icon('search')+'Look up on Scryfall',"",'ghost full lookup')}
 <small>Use set and number for an exact English printing, or enter only a name for a suggested printing. Manual entry works without a lookup.</small>
 ${typeOptions(c?cardType(c):'Unsorted')}
 <label>Finish<select id="finish"  name="f">${['Regular','Foil','Etched'].map(k=>`<option ${c?.f===k?'selected':''}>${k}</option>`).join('')}</select></label><div id="result"></div>
 ${!editing?`<label>Physical copies<input name="qty" type="number" min="1" max="100" value="1" required></label><label>Add to<select name="where"><option value="binder">Storage (home)</option>${db.decks.map(o=>`<option value="${o.id}" ${!duplicate&&d?.id===o.id?'selected':''}>${esc(o.n)}</option>`).join('')}</select></label>`:''}
 ${!editing?storageFields():''}
 <button class="primary">${editing?'Save printing':'Add to collection'}</button>`,f=>{
 const n=f.get('n').trim(),s=f.get('s').trim().toUpperCase(),num=f.get('num').trim(),finish=f.get('f');
 if(!n||!!s!==!!num)return err('Enter a name. Include both set and number or leave both blank.');
 const data={n,s,num,f:finish,image:null,price:null,date:null,type:f.get('kind')};
 if(fetched&&fetched.s===s&&fetched.num===num&&fetched.n===n){
 const price=fetched.rates?fetched.rates[finish]:finish===fetched.f?fetched.price:null;
 Object.assign(data,{image:fetched.image,date:fetched.date,price:price??null})
 }
 if(editing){Object.assign(c,data);done('Printing saved');return}
 applyStorage([data],f);const loc=f.get('where');
 for(let i=0;i<Number(f.get('qty'));i++)db.cards.push({...newCopy(n,loc,loc===binder?[]:[loc]),...data});
 query='';filter='all';resetOrg();done('Added to '+(deck(loc)?.n||address(data)||'storage'))
 });
 const lookup=dialog.querySelector('.lookup'),finish=$('finish'),result=$('result');
 function pricePreview(){
 if(!fetched)return;
 const price=fetched.rates?fetched.rates[finish.value]:finish.value===fetched.f?fetched.price:null;
 result.innerHTML=`<div class="hint">Scryfall USD estimate · ${price!=null?money(price):'Unavailable for this finish'}</div><section class="inlineFacts"></section>`;
 if(fetched.full)cardFacts(result.querySelector('.inlineFacts'),fetched.full);
 else populateReader(result.querySelector('.inlineFacts'),fetched,'owned')
 }
 finish.onchange=pricePreview;
 for(const k of ['setcode','num','cardName'])$(k).oninput=()=>{result.innerHTML='';fetched=null;if(k==='cardName')$('form').elements.kind.value='Unsorted'};
 lookup.onclick=async()=>{
 const s=$('setcode').value.trim().toLowerCase(),num=$('num').value.trim().replace(/^0+(?=\d)/,''),n=$('cardName').value.trim();
 if((!s&&!n)||!!s!==!!num)return err('Provide a card name or both set and number.');
 lookup.disabled=true;lookup.textContent='Looking up…';$('error').textContent='';
 try{
 const data=await readPrint({n,s,num});
 if(!data)throw Error('No match. Check the spelling, set or number.');
 if(!result.isConnected||s!==$('setcode').value.trim().toLowerCase()||num!==$('num').value.trim().replace(/^0+(?=\d)/,'')||n!==$('cardName').value.trim())return;
 if(!data.name||data.lang!=='en')throw Error('No English printing found.');
 const img=(data.image_uris||data.card_faces?.[0]?.image_uris)?.normal;
 fetched={full:data,n:data.name,s:data.set.toUpperCase(),num:data.collector_number,image:img?.startsWith('https://cards.scryfall.io/')?img:null,rates:{Regular:data.prices?.usd,Foil:data.prices?.usd_foil,Etched:data.prices?.usd_etched},date:data.savedDate||Date.now(),legal:data.legalities?.commander};
 $('form').elements.kind.value=readType(data);$('cardName').value=fetched.n;$('setcode').value=fetched.s;$('num').value=fetched.num;
 if(data.finishes?.length){
 const opts={nonfoil:'Regular',foil:'Foil',etched:'Etched'},available=data.finishes.map(k=>opts[k]);
 if(!available.includes(finish.value))finish.value=available[0]||'Regular';
 }
 pricePreview();
 }catch(e){if(result.isConnected)err(e.message.startsWith('No ')||e.message.startsWith('Scryfall')?e.message:'Could not reach Scryfall. Enter the details manually.')}
 finally{lookup.disabled=false;lookup.innerHTML=icon('search')+'Look up on Scryfall'}
 };
}
function download(name,data,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function changeMode(){
 persist();if(!storageOK)return err('Storage unavailable. Export your data before switching collections.');mode=mode==='sample'?'mine':'sample';loadDB();persist();go('decks')
}
function settings(){
 const demo=mode==='sample';
 modal('Settings',`<div class="settingIntro"><div><h3>${demo?'Sample collection':'My collection'}</h3><small>${copyCount(db.cards.length)} · ${plural(db.decks.length,'deck')}</small></div>
 ${btn(demo?'Use my cards':'Explore sample','changeMode()','gold')}</div>
 <div class="optionRows">
 ${optionRow('box','Offline downloads','Save the app, scanner and card details.','offlinePanel()',true)}
 ${optionRow('history','Backup &amp; restore','Export a collection or load a previous copy.','backupPanel()',true)}
 ${optionRow('play','Play','Tap a player’s name to customize the background.',"go('play')",true)}
 </div>
 <p>${demo?'Sample decks and personal cards are kept separately.':'Your collection lives in this browser. Export a backup before clearing data or switching devices.'}</p>
 ${demo?btn('Reset sample decks','resetDemo()','gold'):''}
 <details class="releaseInfo"><summary>About DeckForge · 1.4</summary><p>Assembled means all 100 listed cards are in place. Deck legality is not verified. Changing deck memberships clears swap history.</p>
 <small>Photos are read on your device with <a href="ocr/NOTICE.txt" target="_blank" rel="noopener">Tesseract.js</a>. Pending scans save card information locally. Sample decks use illustrative covers. Card identifiers and name searches go to <a href="https://scryfall.com" target="_blank" rel="noopener">Scryfall</a> for details, artwork and USD estimates. Unofficial fan project. Magic: The Gathering is a trademark of Wizards of the Coast.</small></details>`)
}
function backupPanel(){
 let date;
 try{date=localStorage.getItem('deckforge.export.'+mode)}catch{}
 modal('Backup &amp; restore',`<h3>${mode==='sample'?'Sample collection':'My collection'}</h3>
 <div class="summaryStats"><div>${db.cards.length}<small>Cards</small></div><div>${db.decks.length}<small>Decks</small></div><div>${db.theories.length}<small>Theory decks</small></div></div>
 <p>Includes printings, storage, deck assignments and theory lists. Games, scan queues, swap history and downloaded references stay on this device.</p>
 ${btn(icon('box')+'Export backup','backup()','primary')}
 <small id="backupDate">${date?'Last export requested '+new Date(date).toLocaleString():'No export recorded for this collection.'}</small>
 <hr><label class="backupChoice">Restore a DeckForge backup<input type="file" accept="application/json,.json" onchange="restore(this.files[0]);this.value=''"></label>
 <small>Review the contents before replacing your current collection.</small>${btn('Back to settings','settings()','gold')}`)
}
function resetDemo(){
 confirmAction('Reset sample decks?','This replaces edits to the sample collection. Your own collection is unaffected.','Reset sample',()=>{db=sample();initTheory();persist();go('decks')},true)
}
function backup(){
 const exportedAt=new Date().toISOString();
 download('DeckForge-'+mode+'-'+exportedAt.slice(0,19).replaceAll(':','-')+'.json',JSON.stringify({format:'DeckForge1',exportedAt,collection:mode,decks:db.decks,cards:db.cards,theories:db.theories,places:placeNames()}),'application/json');
 try{localStorage.setItem('deckforge.export.'+mode,exportedAt)}catch{}
 if($('backupDate'))$('backupDate').textContent='Export requested '+new Date(exportedAt).toLocaleString()
}
async function restore(file){
 if(!file)return;
 const parent=$('form');
 try{
 if(file.size>15000000)throw Error();
 const obj=JSON.parse(await file.text());
 if(!parent.isConnected)return;
 const {cards,decks}=obj,ids=new Set(),isID=s=>typeof s==='string'&&/^(?:d[0-3]|[0-9a-f-]{36})$/.test(s),str=(v,max=180)=>typeof v==='string'&&v.length<=max;
 if(obj.format!=='DeckForge1'||!Array.isArray(cards)||!Array.isArray(decks))throw Error();
 for(const d of decks){
 if(!isID(d.id)||ids.has(d.id)||!str(d.n)||!str(d.cmd)||!str(d.colors,5)||!/^[WUBRG]*$/.test(d.colors)||![0,1,2,3].includes(d.art))throw Error();
 ids.add(d.id)
 }
 const copied=new Set();
 for(const c of cards){
 if(!isID(c.id)||copied.has(c.id)||!str(c.n)||!c.n||!str(c.s,8)||!str(c.num,16)||!['Regular','Foil','Etched'].includes(c.f)||!Array.isArray(c.uses)||!c.uses.every(i=>ids.has(i))||new Set(c.uses).size!==c.uses.length||(c.loc!==binder&&!has(c,c.loc))||(c.image!=null&&(!str(c.image,500)||!c.image.startsWith('https://cards.scryfall.io/')))||(c.price!=null&&!Number.isFinite(Number(c.price))))throw Error();
 validateStorage(c);copied.add(c.id)
 }
 const theories=obj.theories||[];validateTheory(theories,isID,str);
 for(const d of [...decks,...theories])validateDeckCover(d);
 const places=obj.places??[];
 if(!Array.isArray(places)||places.some(n=>!str(n,80)||!n.trim())||new Set(places.map(placeKey)).size!==places.length||cards.some(c=>c.home&&!c.home.trim()))throw Error();
 const homes=new Map(places.map(n=>[placeKey(n),n]));
 for(const c of cards)if(c.home){const k=placeKey(c.home);if(!homes.has(k))homes.set(k,c.home);c.home=homes.get(k)}
 const restored={decks,cards,theories,places:[...homes.values()],history:[]};
 const different=obj.collection&&obj.collection!==mode;
 const source=obj.collection==='sample'?'Sample':obj.collection==='mine'?'Personal':'Collection';
 const date=typeof obj.exportedAt==='string'&&Number.isFinite(Date.parse(obj.exportedAt))?' · '+new Date(obj.exportedAt).toLocaleString():'';
 const notice=different?' This backup is from a different collection.':'';
 confirmAction('Replace collection?',`<strong>${source} backup${date}</strong><br>${notice} Replace the current ${mode==='sample'?'sample':'personal'} collection with ${decks.length} physical decks, ${theories.length} theory decks and ${cards.length} cards? This replaces ${db.cards.length} cards and clears swap history.`,'Restore',()=>{
  try{localStorage.setItem(key(),JSON.stringify(restored))}
  catch{return err('Not enough browser storage. Your collection was unchanged.')}
  db=restored;storageOK=true;
  try{localStorage.removeItem('deckforge.export.'+mode)}catch{}
  go('decks');toast('Backup loaded')
 },true)
 }catch{err('Invalid or oversized DeckForge backup. Your collection was unchanged.')}
}
render();

