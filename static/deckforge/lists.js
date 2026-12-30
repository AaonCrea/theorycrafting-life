'use strict';
// List interchange is additive. Physical locations and links stay with existing copies.
const listMax=50000, listBytes=12*1024*1024;
const listKey=s=>normalize(s).replace(/[^a-z0-9]/g,'');
const listFields={
 n:['name','cardname','card','productname'],qty:['quantity','qty','count','amount','cardcount','copies','owned','totalquantity'],
 s:['setcode','editioncode','set','edition','expansioncode'],num:['collectornumber','collector','number','cardnumber','collectorno','cardno','cn'],
 f:['finish','foiling','printingfinish','foil','isfoil','treatment'],condition:['condition','grade','cardcondition'],
 trade:['trade','fortrade','availablefortrade'],home:['home','storage','homelocation'],page:['page','divider'],slot:['slot','pocket'],
 type:['cardtype','type','category'],section:['section','board','zone'],deck:['deckname'],cmd:['commandername'],colors:['coloridentity']
};
function listCell(v){
 const raw=String(v??'');
 // Escape spreadsheet formulas even in user-entered labels and card names.
 const safe=/^\s*[=+@-]/.test(raw)?"'"+raw:raw;
 return /[",\r\n;\t]/.test(safe)?'"'+safe.replaceAll('"','""')+'"':safe
}
function parseDelimited(text,sep){
 const lines=[];let fields=[],buf='',line=1,start=1,quoted=false,end=false;
 function finish(){fields.push(buf.trim().replace(/^'(?=[=+@-])/ ,''));buf='';end=false}
 for(let i=0;i<=text.length;i++){
  const ch=text[i]??'\n';
  if(quoted){
   if(ch==='"'){if(text[i+1]==='"'){buf+='"';i++}else{quoted=false;end=true}}
   else{buf+=ch;if(ch==='\n')line++}
  }else if(ch===sep)finish();
  else if(ch==='\n'){
   finish();if(fields.some(Boolean))lines.push({line:start,fields});
   start=++line;fields=[]
  }else if(ch==='"'&&!buf&&!end)quoted=true;
  else if(end&&!/\s/.test(ch))throw Error('Line '+line+' has extra text after a quoted cell.');
  else buf+=ch
 }
 if(quoted)throw Error('Unclosed quotation mark on line '+start+'.');
 return lines
}
function listFinish(v){
 const k=listKey(v);
 if(['','regular','normal','nonfoil','non','no','false','0','standard','n'].includes(k))return 'Regular';
 if(['1','true','yes','foil','f','y','traditionalfoil'].includes(k))return 'Foil';
 if(['e','etched','etchedfoil','foiletched'].includes(k))return 'Etched';
 throw Error('Unknown finish. Use Regular, Foil or Etched.')
}
function listGrade(v){
 if(!v||listKey(v)==='ungraded')return '';
 const match=Object.entries(grades).find(([k,s])=>listKey(v)===listKey(k)||listKey(v)===listKey(s));
 if(!match)throw Error('Unknown condition. Use NM, LP, MP, HP or DMG.');
 return match[0]
}
function readList(raw,filename=''){
 const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!text)throw Error('Choose a file or paste a list first.');
 if(text.length>listBytes||text.includes('\0')||text.includes('\uFFFD'))throw Error('Use a UTF-8 list up to 12 MB.');
 if(/^[\[{]\s*["{]/.test(text))throw Error('For a JSON backup, use Settings → Backup & restore.');
 const rows=[],meta={},warnings=new Set();let total=0,excluded=0;
 function add(obj,line){
  try{
   const qty=obj.qty||'1';
   if(!/^\d+$/.test(qty)||Number(qty)<1)throw Error('Use a positive whole number for the quantity.');
   const n=(obj.n||'').trim(),s=(obj.s||'').toUpperCase(),num=obj.num||'';
   if(!n||n.length>140||/[\u0000-\u001f]/.test(n)||/^\d+[xX]?$/.test(n))throw Error('Enter a valid card name.');
   if((s&&!/^[A-Z0-9]{2,8}$/.test(s))||(num&&(!s||num.length>16||/\s/.test(num))))throw Error('Check set code and collector number.');
   if(total+Number(qty)>listMax)throw Error('Split lists larger than 50,000 copies.');
   const c={n,s,num,f:listFinish(obj.f||''),qty:Number(qty)};
   if(!obj.f&&!s)c.anyFinish=true;
   if(s&&!num)warnings.add('A set without a number identifies a set only.');
   if(categories.includes(obj.type))c.type=obj.type;
   const grade=listGrade(obj.condition);if(grade)c.condition=grade;
   if(obj.trade){
    const flag=listKey(obj.trade);
    if(['yes','1','true','fortrade','y'].includes(flag))c.trade=true;
    else if(!['no','0','false','n'].includes(flag))throw Error('Trade should be Yes or No.')
   }
   for(const k of ['home','page','slot'])if(obj[k])c[k]=obj[k];
   try{validateStorage(c)}catch{throw Error('Check the storage fields. Home allows 80 characters, page and slot allow 20.')}
   if(obj.section&&/^(commander|command zone)$/i.test(obj.section)&&!meta.cmd)meta.cmd=n;
   for(const k of ['deck','cmd','colors'])if(obj[k]&&!meta[k])meta[k]=obj[k];
   total+=c.qty;rows.push(c)
  }catch(e){throw Error('Line '+line+' · '+e.message)}
 }
 const first=text.split('\n',1)[0],sep=['\t',',',';'].find(d=>first.includes(d)&&first.split(d).some(h=>listFields.n.includes(listKey(h))));
 if(sep){
  const table=parseDelimited(text,sep),headers=table.shift().fields.map(listKey),pos={};
  for(const [key,aliases] of Object.entries(listFields)){
   const col=aliases.find(a=>headers.includes(a));
   if(col)pos[key]=headers.indexOf(col)
  }
  if(pos.n==null)throw Error('The CSV needs a Name column.');
  for(const {line,fields} of table){
   if(fields.length!==headers.length)throw Error('Line '+line+' · Column count differs from the header. Put names containing commas in double quotes.');
   const record=Object.fromEntries(Object.entries(pos).map(([k,i])=>[k,fields[i]]));
   if(/^(sideboard|maybeboard|considering|tokens?|companion|extras)$/i.test(record.section||'')){excluded++;continue}
   add(record,line)
  }
 }else{
  if(/\.(csv|tsv)$/i.test(filename)||/^(?:"?(?:quantity|qty|count|card name|name)"?)[;,\t]/i.test(first))throw Error('Use a CSV with a Name column, or a plain text decklist.');
  let section='main';
  for(const [i,row] of text.split('\n').entries()){
   let line=row.trim();if(!line)continue;
   const tag=line.match(/^\/\/\s*(Deck|Commander|Colors)\s*:\s*(.+)$/i);
   if(tag){meta[({deck:'deck',commander:'cmd',colors:'colors'})[tag[1].toLowerCase()]]=tag[2].trim();continue}
   const title=line.replace(/^\/\/\s*/,'').replace(/^\[(.+)\]$/,'$1').replace(/\s*(?:\(\d+\)|:)\s*$/,'');
   if(/^(deck|mainboard|main deck|maindeck|main|commanders?|command zone|sideboard|maybeboard|considering|tokens?|companion)$/i.test(title)){
    section=/^command/i.test(title)?'Commander':/^(sideboard|maybeboard|considering|tokens?|companion)$/i.test(title)?'skip':'main';continue
   }
   if(line.startsWith('//')||line.startsWith('#')||/^(lands?|creatures?|artifacts?|instants?|sorceries|enchantments?|planeswalkers?|battles?|spells|other|unsorted)$/i.test(title))continue;
   if(section==='skip'||/^SB:\s*/i.test(line)){excluded++;continue}
   const commander=/\s+\*CMDR\*$/i.test(line);
   line=line.replace(/\s+\*CMDR\*$/i,'').trim();
   if(/^(?:[+-]?\d+(?:\.\d+)?[xX]?\s+|[+-]?\d+$)/.test(line)&&!/^\d+[xX]?\s+\S+/.test(line))throw Error('Line '+(i+1)+' · Check the quantity and card name.');
   const fm=line.match(/\s+\*(F|E|ETCHED)\*$/i);
   if(fm)line=line.slice(0,fm.index);
   const amount=line.match(/^(\d+)[xX]?\s+/);
   if(amount)line=line.slice(amount[0].length);
   const print=line.match(/\s+\(([A-Za-z0-9]{2,8})\)(?:\s+(\S+))?$/);
   if(print)line=line.slice(0,print.index);
   add({n:line,qty:amount?.[1],s:print?.[1],num:print?.[2],f:fm?.[1],section:commander?'Commander':section},i+1);
   if(section==='Commander')section='main'
  }
 }
 if(!rows.length)throw Error('No cards found in the main list.');
 if(excluded)warnings.add(excluded+' sideboard or extra rows skipped.');
 return {rows,total,meta,warnings:[...warnings]}
}
function listRows(cards,detail=false,plain=false){
 const counts=new Map();
 for(const c of cards){
  const r={n:c.n,s:plain?'':c.s||'',num:plain?'':c.num||'',f:plain?'Regular':c.f||'Regular'};
  if(detail)for(const k of ['condition','home','page','slot','trade'])r[k]=c[k]||'';
  const key=JSON.stringify(r);
  if(!counts.has(key))counts.set(key,{...r,qty:0,type:cardType(c)});
  counts.get(key).qty+=c.qty||1
 }
 return [...counts.values()].sort((a,b)=>a.n.localeCompare(b.n)||a.s.localeCompare(b.s)||a.num.localeCompare(b.num)||a.f.localeCompare(b.f))
}
function listOutput(cards,d,format,detail=false){
 const rows=listRows(cards,detail&&format==='csv',format==='simple');
 const cmd=c=>!!d&&nameKey(c.n)===nameKey(d.cmd);
 if(d)rows.sort((a,b)=>Number(cmd(b))-Number(cmd(a)));
 if(format==='csv'){
  const head=['Quantity','Name','Set Code','Collector Number','Finish','Card Type'];
  if(detail)head.push('Condition','Trade','Home','Page','Slot');
  if(d)head.push('Section','Deck Name','Commander Name','Color Identity');
  return [head,...rows.map(c=>{
   const row=[c.qty,c.n,c.s,c.num,c.f,c.type];
   if(detail)row.push(c.condition,c.trade?'Yes':'No',c.home,c.page,c.slot);
   if(d)row.push(cmd(c)?'Commander':'Main',d.n,d.cmd,d.colors);
   return row
  })].map(row=>row.map(listCell).join(',')).join('\r\n')
 }
 const lines=[];
 if(d&&format!=='simple')lines.push('// Deck: '+d.n,'// Commander: '+d.cmd,...(d.colors?['// Colors: '+d.colors]:[]),'');
 for(const r of rows){
  lines.push(r.qty+' '+r.n+(r.s?' ('+r.s+')'+(r.num?' '+r.num:''):'')+(r.f==='Foil'?' *F*':r.f==='Etched'?' *E*':''))
 }
 return lines.join('\n')
}

function listPool(cards){
 const map=new Map();
 for(const c of cards){
  const key=nameKey(c.n)+'\0'+c.f;
  if(!map.has(key))map.set(key,new Map());
  const group=map.get(key),print=c.s.toUpperCase()+'\0'+c.num.toLowerCase();
  if(!group.has(print))group.set(print,[]);
  group.get(print).push(c)
 }
 function take(c){
  const group=map.get(nameKey(c.n)+'\0'+c.f);if(!group)return;
  const k=c.s+'\0'+c.num.toLowerCase();
  const code=c.num?k:c.s?[...group.keys()].find(v=>v.startsWith(c.s+'\0')):group.keys().next().value;
  const stack=group.get(code);if(!stack)return;
  const copy=stack.pop();if(!stack.length)group.delete(code);
  return copy
 }
 return c=>take(c)||(c.anyFinish&&(take({...c,f:'Foil'})||take({...c,f:'Etched'})))
}
function planList(source,parsed,options){
 const {kind,id,create,fill,reuse,defaults={}}=options,owned=kind==='owned',draft=kind==='theory';
 const next=structuredClone(source),decks=draft?next.theories:next.decks;
 const d=owned?null:create?{...create,id:newID(),...(draft?{items:[]}:{})}:decks.find(x=>x.id===id);
 if(!owned&&!d)throw Error('The selected deck is unavailable.');
 if(create)decks.unshift(d);
 let added=0,used=0,skipped=0,shared=0,auto=false;
 const rows=parsed.rows.map(c=>({...c}));
 if(create&&!rows.some(c=>nameKey(c.n)===nameKey(d.cmd))){
  rows.unshift({n:d.cmd,qty:1,s:'',num:'',f:'Regular'});auto=true
 }
 if(draft){
  const byName=new Map(d.items.map(c=>[nameKey(c.n),c.qty]));
  const entries=[];
  for(const row of rows){
   const k=nameKey(row.n),match=byName.get(k)||0;
   const skip=fill?Math.min(row.qty,match):k===nameKey(d.cmd)&&match?1:0;
   byName.set(k,match-skip);skipped+=skip;
   if(entries.length+row.qty-skip>500)throw Error('Theory decks can hold up to 500 cards.');
   for(let i=skip;i<row.qty;i++)entries.push(row)
  }
  appendWants(d,entries);added=entries.length
 }else{
  const existing=owned?next.cards:next.cards.filter(c=>has(c,id));
  const present=listPool(existing);
  const available=owned||!reuse?null:listPool(next.cards.filter(c=>!has(c,d.id)).sort((a,b)=>a.uses.length-b.uses.length).reverse());
  const homes=new Map([...(next.places||[]),...next.cards.map(o=>o.home).filter(Boolean)].map(n=>[placeKey(n),n]));
  // Resolve explicit printings first so name-only rows can't consume their matches.
  rows.sort((a,b)=>Number(!!b.num)+Number(!!b.s)-Number(!!a.num)-Number(!!a.s)||Number(!!a.anyFinish)-Number(!!b.anyFinish));
  const commander=d&&existing.some(c=>nameKey(c.n)===nameKey(d.cmd));
  let protectedCommander=!!commander;
  for(const row of rows){
   for(let i=0;i<row.qty;i++){
    const isCmd=d&&nameKey(row.n)===nameKey(d.cmd);
    if((fill&&present(row))||(isCmd&&protectedCommander)){
     if(isCmd)protectedCommander=false;
     skipped++;continue
    }
    const match=available?.(row);
    if(match){
     if(match.uses.length)shared++;
     used++;match.uses.push(d.id);continue
    }
    const copy=newCopy(row.n,owned?binder:d.id,owned?[]:[d.id],row.s,row.num,row.f);
    if(row.type)copy.type=row.type;
    for(const key of ['home','page','slot','condition','trade'])if(row[key]||defaults[key])copy[key]=row[key]||defaults[key];
    if(copy.home){
     const k=placeKey(copy.home);
     if(!homes.has(k))homes.set(k,copy.home);
     copy.home=homes.get(k)
    }
    validateStorage(copy);next.cards.push(copy);added++
   }
  }
  if(added)next.places=[...homes.values()]
 }
 return {next,d,added,used,shared,skipped,auto}
}
function listControls(kind,id=''){
 return `<div class="listActions">${btn(icon('listIn',16)+'Import',`importCards('${kind}','${id}')`,'listBtn') }${btn(icon('listOut',16)+'Export',`exportCards('${kind}','${id}')`,'listBtn')}</div>`
}
function listPicker(optional=false){
 return `<div class="listPicker"><label class="pickList">${icon('listIn',18)}Choose TXT or CSV<input type="file" accept=".txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values" id="listFile" onchange="loadListFile(this)"></label>
 <label>${optional?'Or paste a list (optional)':'Or paste your list'}<textarea id="listInput" name="list" rows="${optional?4:6}" placeholder="1 Sol Ring (CMM) 410&#10;1 Arcane Signet&#10;12 Forest" oninput="this.dataset.filename=''" spellcheck="false"></textarea></label>
 <small id="listFileHint">One card per line, or a CSV with Name and Quantity columns. Use *F* for foil and *E* for etched in text.</small></div>`
}
async function loadListFile(input){
 const file=input.files[0],form=$('form');if(!file)return;
 const area=$('listInput'),hint=$('listFileHint'),submit=form.querySelector('button.primary:not([type=button])');
 if(submit)submit.disabled=true;
 input.disabled=true;area.readOnly=true;hint.textContent='Reading list…';
 try{
  if(file.size>listBytes)throw Error('Use a file up to 12 MB.');
  const content=await file.text();if(!form.isConnected)return;
  area.value=content;area.dataset.filename=file.name;
  const parsed=readList(content,file.name),meta=parsed.meta;
  if(form.elements.cmd&&!form.elements.cmd.value&&meta.cmd&&meta.cmd.length<=110)form.elements.cmd.value=meta.cmd;
  if(form.elements.n&&!form.elements.n.value)form.elements.n.value=(meta.deck||file.name.replace(/\.[^.]+$/,'')).slice(0,55);
  if(meta.colors&&/^[WUBRG]+$/.test(meta.colors)&&!form.querySelector('input[name=mana]:checked'))
   for(const el of form.querySelectorAll('input[name=mana]'))el.checked=meta.colors.includes(el.value);
  form.refreshCover?.();
  hint.textContent=file.name+' · '+plural(parsed.total,'card');$('error').textContent=''
 }catch(e){if(form.isConnected){hint.textContent='Check your file or edit the text below.';err(e.message)}}
 finally{input.value='';input.disabled=false;area.readOnly=false;if(submit)submit.disabled=false}
}
function listOptions(physical){
 return (physical?'<label class="check"><input type="checkbox" name="reuse" checked>Use owned copies first</label><small>Available copies are used first. Copies in other decks become shared. Unmatched cards create new owned copies.</small>':'')+
 '<label>Matching copies<select name="fill"><option value="missing">Add missing quantities only</option><option value="add">Add every quantity</option></select></label>'
}
function importCards(kind,id=''){
 const owned=kind==='owned',draft=kind==='theory',d=owned?null:draft?theory(id):deck(id);
 const title=owned?'Import owned cards':'Import decklist';
 modal(title,`<small class="listDestination">${mode==='sample'?'Sample data':'My cards'} · ${owned?'Collection':esc(d.n)}</small>
 ${listPicker()}${listOptions(kind==='physical')}
 <small>${draft?'Theory lists use names and quantities. Owned cards stay unchanged.':owned?'Names alone match any finish. Set codes and finish markers narrow the match. New copies go into storage.':'Matching checks copies already listed in this deck. The commander is kept if already present.'}</small>
 ${draft?'':storageFields()}<button class="primary">Review import</button>`,f=>reviewList(f,{kind,id}))
}
function reviewList(f,options){
 const input=$('listInput'),text=input.value,parsed=text.trim()||!options.create?readList(text,input.dataset.filename):{rows:[],total:0,warnings:[],meta:{}};
 const draft=options.kind==='theory',owned=options.kind==='owned',defaults={};
 for(const k of ['home','page','slot','condition','trade'])if(f.get(k))defaults[k]=k==='trade'?true:f.get(k).trim();
 Object.assign(options,{defaults,fill:f.get('fill')!=='add',reuse:f.has('reuse')});
 function compute(){return planList(db,parsed,options)}
 const plan=compute(),changed=plan.added+plan.used;
 const form=$('form'),old=Array.from(form.children).filter(o=>o.id!=='error'),prior=form.onsubmit,scroll=dialog.scrollTop;
 const panel=document.createElement('section');panel.className='stack listReview';
 const extra=[...parsed.warnings];
 if(!draft&&parsed.rows.some(r=>r.anyFinish))extra.push('Name-only entries can match any finish. New copies default to regular.');
 if(plan.auto)extra.push('Commander added from the deck settings.');
 if(plan.shared)extra.push(copyCount(plan.shared)+' shared with another deck. Use Swaps to move them.');
 if(draft)extra.push('Only the theory list changes. Printing and storage details are ignored.');
 if(!draft&&!owned&&plan.added)extra.push('This will add '+copyCount(plan.added)+' to your collection. Use a theory deck if you don’t own them.');
 if(!changed)extra.push('The destination already covers these quantities.');
 const label=owned?'Collection':plan.d.n;
 panel.innerHTML=`<h3 class="long">Review · ${esc(label)}</h3>
 <small>${mode==='sample'?'Sample data':'My cards'} · ${plural(parsed.total,'card')} in list</small>
 <div class="summaryStats"><div>${plan.added}<small>${draft?'To add':'New copies'}</small></div><div>${plan.used}<small>Reused</small></div><div>${plan.skipped}<small>Skipped</small></div></div>
 ${extra.map(n=>'<p class="listNote">'+esc(n)+'</p>').join('')}
 <div class="listSample">${parsed.rows.slice(0,12).map(c=>`<div><b>${c.qty}×</b><span>${esc(c.n)}<small>${info(c)}</small></span></div>`).join('')}${parsed.rows.length>12?'<small>+ '+(parsed.rows.length-12)+' more rows</small>':''}</div>
 <small>Check names and quantities. The preview checks the list format only. No cards will be removed.</small>
 <div class="listFooter"><button type="button" class="ghost">Back</button><button class="primary" ${changed?'':'disabled'}>${options.create?'Create deck':'Confirm import'}</button></div>`;
 const saved=old.map(el=>el.style.display);old.forEach(el=>el.style.display='none');
 form.insertBefore(panel,$('error'));$('error').textContent='';dialog.scrollTop=0;
 panel.querySelector('.ghost').onclick=()=>{
  panel.remove();old.forEach((el,i)=>el.style.display=saved[i]);$('error').textContent='';form.onsubmit=prior;dialog.scrollTop=scroll
 };
 form.onsubmit=e=>{
  e.preventDefault();if(!changed||!panel.isConnected)return;
  try{
   // Rebuild from the live collection so price lookups completed during review survive.
   const final=compute();
   if(['added','used','skipped','shared'].some(k=>final[k]!==plan[k]))throw Error('Counts changed. Go back and review the list again.');
   localStorage.setItem(key(),JSON.stringify(final.next));
   db=final.next;storageOK=true
  }catch(ex){return err(ex.name==='QuotaExceededError'?'Not enough local space. No changes saved. Split the list or free space.':ex.message)}
  const dest=options.create?db[draft?'theories':'decks'].find(d=>d.n===options.create.n).id:options.id;
  go(owned?'collection':draft?'theory':'decks',dest||'');
  toast('Imported '+plural(changed,'card'));
  if(!draft&&!busy&&plan.added&&plan.added<=500)lookupTypes()
 }
}
function listFeedback(message){
 const label=$('listFeedback');if(label)label.textContent=message
}
async function copyListText(){
 const area=$('listOutput');area.focus();area.select();
 try{await navigator.clipboard.writeText(area.value);listFeedback('List copied')}
 catch{if(document.execCommand('copy'))listFeedback('List copied');else err('Select the text and use Copy.')}
}
function exportCards(kind,id=''){
 const owned=kind==='owned',draft=kind==='theory',d=owned?null:draft?theory(id):deck(id);
 const all=owned?db.cards:draft?d.items:status(db,id).list;
 const subset=owned&&tab==='collection'&&filter!=='unowned'&&visibleCopies.length&&visibleCopies.length<all.length?visibleCopies:null;
 const title=owned?'Export owned cards':'Export decklist';
 let value='',csv=false;
 modal(title,`<small class="listDestination">${mode==='sample'?'Sample data':'My cards'} · ${esc(d?.n||'Collection')}</small>
 ${subset?`<label>Include<select id="listScope"><option value="all">All owned · ${all.length}</option><option value="filtered">Filtered copies · ${subset.length}</option></select></label>`:''}
 <label>File format<select id="listFormat"><option value="text">TXT · ${draft?'Decklist':'With printings'}</option><option value="simple">TXT · Names and quantities</option><option value="csv">CSV · Spreadsheet</option></select></label>
 ${owned?'<label class="check" id="listDetail"><input type="checkbox">Include condition, trade and storage details</label>':''}
 <small id="listCaption"></small><textarea readonly id="listOutput" aria-label="List preview" rows="8" onclick="this.select()" spellcheck="false"></textarea>
 <small>${owned?'Each physical copy is counted once. To preserve deck assignments, use Backup &amp; restore.':draft?'Theory decks export planned quantities, regardless of ownership.':'Includes every listed copy, even those waiting for a swap.'}</small>
 <small class="listDestination" id="listFeedback" role="status"></small><div class="listFooter">${btn('Copy','copyListText()')}<button class="primary">Save file</button></div>`,()=>{
  if(!value)return;
  const base=(d?.n||'DeckForge-Owned').replace(/[\\/:*?"<>|]/g,'-');
  download(base+($('listScope')?.value==='filtered'?'-Filtered':'')+(csv?'.csv':'.txt'),csv?'\uFEFF'+value:value,csv?'text/csv':'text/plain',()=>listFeedback('File saved'))
 });
 function update(){
  listFeedback('');
  const format=$('listFormat').value;csv=format==='csv';
  const cards=$('listScope')?.value==='filtered'?subset:all;
  const detail=$('listDetail');if(detail)detail.style.display=csv?'flex':'none';
  value=cards.length?listOutput(cards,d,format,!!detail?.querySelector('input').checked):'';
  $('listOutput').value=value;
  $('listCaption').textContent=cards.length?plural(cards.reduce((n,c)=>n+(c.qty||1),0),'card')+' · '+plural(new Set(cards.map(c=>nameKey(c.n))).size,'name'):'No cards to export.';
  for(const b of $('form').querySelectorAll('.listFooter button'))b.disabled=!value;
 }
 $('form').onchange=update;update()
}
