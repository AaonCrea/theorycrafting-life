'use strict';
let study=null;
const metrics=new Map();
try{
 const saved=JSON.parse(sessionStorage.getItem('deckforge.metrics.v2')||'[]');
 for(const [name,row] of saved)if(typeof name==='string'&&typeof row?.frontLand==='boolean'&&Number.isFinite(row.value)&&row.value>=0&&typeof row.cost==='string'&&typeof row.direct==='string')metrics.set(name,row)
}catch{}
function saveMetrics(){
 try{sessionStorage.setItem('deckforge.metrics.v2',JSON.stringify([...metrics].slice(-1500)))}catch{}
}
function indexMetrics(data){
 if(!data?.name||!data.type_line)return;
 const lines=data.card_faces?.map(f=>f.type_line)||[];
 const first=lines[0]||data.type_line.split(' // ')[0];
 const isLand=t=>/\bLand\b/.test((t||'').split(' — ')[0]);
 const frontLand=isLand(first),backLand=!frontLand&&data.layout==='modal_dfc'&&lines.slice(1).some(isLand);
 const value=data.cmc??data.card_faces?.[0]?.cmc;
 if(!frontLand&&!Number.isFinite(value))return;
 metrics.set(nameKey(data.name),{value:frontLand?0:value,frontLand,backLand,...manaMetadata(data)})
}
function studyCards(d,draft){
 const list=draft?d.items.flatMap(c=>Array(c.qty).fill(c)):status(db,d.id).list;
 return list.map(c=>{
  const key=nameKey(c.n),type=cardType(c);
  if(!metrics.has(key)){const basic=basicMetadata(c.n);if(basic)metrics.set(key,basic)}
  return {id:c.id,n:c.n,frontLand:type==='Unsorted'?null:type==='Lands',...metrics.get(key)}
 })
}
const analysisButton=(id,draft)=>btn(icon('chart',18)+'Analysis',`openAnalysis('${id}',${draft})`,'ghost analysisButton');
function openAnalysis(id,draft){
 dialog.close();
 const ownPage=active===id&&tab===(draft?'theory':'decks');
 study={draft,id,viewColors:false,color:{turn:3,need:1,includeCmd:true,conditional:false,a:'',b:'',selected:''},partner:'',backs:false,skip:false,adjust:null,turn:0,min:2,max:4,bucket:null,
  fetched:new Set(),loading:false,hand:[],returnShop:ownPage&&shopping};
 active=id;tab=draft?'theory':'decks';query='';filter='all';checks.clear();
 render();window.scrollTo(0,0)
}
function exitAnalysis(){go(tab,active,study.returnShop?'shop':'all')}
function getDeckForAnalysis(){return study.draft?theory(study.id):deck(study.id)}
function libraryReport(){
 const d=getDeckForAnalysis(),cards=studyCards(d,study.draft);
 return summarizeLibrary(cards,d.cmd,study.partner,study.backs)
}
function resetExperiment(){
 study.adjust=null;study.hand=[];study.bucket=null;study.turn=0;study.min=2;study.max=4
}
function updateAnalysisOption(k,value){
 if(k==='skip'){
  const oldDraws=7+Math.max(0,study.turn-Number(study.skip));
  const draws=7+Math.max(0,study.turn-Number(value));
  study.min=Math.min(draws,study.min);
  study.max=study.max===oldDraws?draws:Math.min(draws,study.max);
 }else resetExperiment();
 study[k]=value;
 showAnalysis()
}
function percent(p){
 if(p==null)return '—';
 if(p>0&&p<0.0005)return '<0.1%';
 if(p<1-1e-12&&p>0.9995)return '>99.9%';
 return (Math.min(1,Math.max(0,p))*100).toFixed(1)+'%'
}
function deltaOdds(a,b){
 if(a==null||b==null)return '';
 const diff=(a-b)*100;
 return (Math.abs(diff)<0.05?'0.0':(diff>0?'+':'')+diff.toFixed(1))+' pp'
}
function showAnalysis(){
 const s=study,d=getDeckForAnalysis(),list=studyCards(d,s.draft);
 if(s.partner&&!list.some(c=>nameKey(c.n)===s.partner)){s.partner='';resetExperiment()}
 const report=libraryReport(),size=report.library.length;
 const signature=JSON.stringify(list.map(c=>c.id));
 if(s.signature&&signature!==s.signature)resetExperiment();
 s.signature=signature;
 const names=[...new Set(list.map(c=>c.n))].filter(n=>nameKey(n)!==nameKey(d.cmd)).sort((a,b)=>a.localeCompare(b));
 const needed=[...new Map(list.filter(c=>!metrics.has(nameKey(c.n))&&!s.fetched.has(nameKey(c.n))).map(c=>[nameKey(c.n),c.n])).values()];
 if(needed.length&&!s.loading)loadAnalysis(s,needed);
 const missing=[...report.unknownType,...report.unknownValue],incomplete=list.length!==100;
 const optionsOpen=document.getElementById('mathOptions')?.open;
 main.innerHTML=`<section class="analysis">
 <div class="spread">${btn(s.draft?'Theory deck':'Physical deck','exitAnalysis()','gold')}<span class="muted tiny">Deck analysis</span></div>
 <div class="studyHead">${deckCover(d)}<div class="shrink"><h1 class="long">${esc(d.n)}</h1>${meta(size+' in library',report.unknownType.length?'Land count pending':plural(report.lands.length,'land'),...(report.unknownType.length?[]:[plural(size-report.lands.length,'nonland')]))}</div></div>
 ${incomplete||!report.removed?`<p class="hint warn">${incomplete?'This list has '+list.length+' cards. Results use the listed cards only. ':''}${!report.removed?'The named commander is missing from the list, so no copy was removed for it.':''}</p>`:''}
 <details class="mathOptions" id="mathOptions" ${optionsOpen?'open':''}><summary>${icon('settings',17)}<span>${s.skip?'Skip first draw':'Draw on turn 1'} · ${report.excluded.length} in command zone${s.backs?' · Land backs on':''}</span>${icon('chev',16)}</summary>
 <div class="stack"><p>Outside the draw pile and spell curve: ${report.excluded.map(esc).join(' and ')||'None'}. The analysis uses the full list, including cards to buy or borrow.</p>
 <label>Second commander, if any<select onchange="updateAnalysisOption('partner',this.value)"><option value="">None</option>${names.map(n=>`<option value="${esc(nameKey(n))}" ${s.partner===nameKey(n)?'selected':''}>${esc(n)}</option>`).join('')}</select></label>
 <label class="check"><input type="checkbox" ${s.skip?'checked':''} onchange="updateAnalysisOption('skip',this.checked)">Skip the first draw when going first in a duel</label>
 ${report.alternates.length?`<label class="check"><input type="checkbox" ${s.backs?'checked':''} onchange="updateAnalysisOption('backs',this.checked)">Count modal land backs as lands (${report.alternates.length})</label><small>${report.alternates.map(o=>esc(o.n)).join(', ')}</small>`:''}
 <p>By default a card’s front face determines whether it counts as a land. Counting a land back moves that card out of the spell curve. Mana values come from Scryfall. The curve ignores cost reductions and treats X as zero.</p></div></details>
 ${studySwitch(s)}
 ${s.viewColors&&size?'<div id="colorStudy"></div>':`
 ${s.loading?`<div class="loadnote" role="status">Looking up mana costs and land abilities on Scryfall…</div>`:missing.length?`<div class="hint warn stack tight long"><span>${plural(missing.length,'card')} missing data. ${report.unknownType.length?'Land odds are paused until each card has a type.':'The curve uses only cards with known mana values.'}</span><small>${[...new Set(missing.map(c=>esc(c.n)))].join(', ')}</small>${btn('Retry lookup','retryMetrics()','gold')}</div>`:''}
 ${!size?empty('Add cards to the decklist to see the mana curve and land odds.'):`
 <div class="labGrid"><div class="labCol"><article class="labCard" id="curveBox"></article><article class="labCard handBox" id="drawBox"></article></div>
 <article class="labCard oddsBox" id="oddsBox"></article></div>`}`}
 </section>`;
 if(!size)return;
 if(s.viewColors){paintColorStudy(report);return}
 paintCurve(report);paintHand(report);paintOdds(report)
}
function retryMetrics(){study.fetched.clear();showAnalysis()}
async function loadAnalysis(s,names){
 s.loading=true;
 for(const n of names)s.fetched.add(nameKey(n));
 try{
 for(let i=0;i<names.length&&s===study;i+=75){
 const batch=names.slice(i,i+75);
 const data=await requestCard('collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:batch.map(n=>({name:n.split(' // ')[0].replaceAll('’',"'")}))})});
 for(const card of data?.data||[]){indexMetrics(card);rememberPrint(card,true)}
 }
 }catch{/* Any unresolved names are shown with a retry button. */}
 finally{
 saveMetrics();s.loading=false;
 if(study===s){const next=libraryReport();s.hand=s.hand.map(c=>next.library.find(v=>v.id===c.id)).filter(Boolean);showAnalysis()}
 }
}
function paintCurve(r){
 const max=Math.max(1,...r.bins.map(b=>b.length)),s=study;
 const partial=r.unknownType.length+r.unknownValue.length;
 $('curveBox').innerHTML=`<div class="spread"><h2>Mana curve</h2><div class="avg"><b>${r.average==null?'—':r.average.toFixed(2)}</b><small>Avg. mana value</small></div></div>
 <div class="manaPlot" aria-label="Nonland counts by mana value">${r.bins.map((b,i)=>{
 const label=i===7?'7+':i;
 return `<button type="button" aria-label="Mana value ${label}, ${plural(b.length,'card')}" aria-pressed="${s.bucket===i}" ${b.length?'':'disabled'} onclick="selectBucket(${i})"><span class="stick"><span style="height:${100*b.length/max}%"><b>${b.length}</b></span></span><span class="xValue">${label}</span></button>`
 }).join('')}</div>
 <div class="tiny muted plotHelp">${s.loading&&partial?'Loading the spell curve…':r.known?plural(r.known,'nonland card')+' · Tap a bar to see the cards.':'No known nonland mana values.'}</div>
 <div id="inBucket"></div>`;
 if(s.bucket!==null)paintBucket(r)
}
function selectBucket(i){
 study.bucket=study.bucket===i?null:i;
 const r=libraryReport();
 document.querySelectorAll('.manaPlot button').forEach((b,index)=>b.setAttribute('aria-pressed',String(index===study.bucket)));
 paintBucket(r)
}
function paintBucket(r){
 const i=study.bucket;
 $('inBucket').innerHTML=i===null?'':`<div class="bucketLabel">Mana value ${i===7?'7+':i}</div>`+groupCards(r.bins[i]).map(g=>cardLine(g.copies[0],g.copies.length)).join('')
}
function cardLine(c,n){
 return `<button class="cardline" onclick="${study.draft?'wantDetails':'detail'}('${c.id}')">${n?`<span class="qty">${n}×</span>`:''}<span class="namepart">${esc(c.n)}</span><span class="${c.land?'price':'muted'} tiny">${c.land?'Land':c.frontLand==null?'Unknown':c.value==null?'—':'MV '+esc(c.value)}</span>${icon('chev',15)}</button>`
}
function paintHand(r){
 const s=study,can=r.library.length>=7,lands=s.hand.filter(c=>c.land).length;
 $('drawBox').innerHTML=`<div class="spread"><h2>Test hand</h2>${can?btn(s.hand.length?'Draw again':'Draw seven','drawHand()','ghost'):''}</div>
 <p class="tiny">${!can?'At least seven cards are needed.':!s.hand.length?'Deal seven from the actual list without moving any cards.':r.unknownType.length?'Drawn from the actual list. Some types are unknown.':plural(lands,'land')+' · '+plural(7-lands,'nonland')+' · Actual list'}</p>${s.hand.map(c=>cardLine(c)).join('')}`
}
function drawHand(){
 const r=libraryReport();
 study.hand=dealSeven(r.library);paintHand(r)
}

function landChoice(n){
 const s=study;
 s.turn=n;
 const seen=7+Math.max(0,n-Number(s.skip));
 s.min=n||2;s.max=n?seen:4;paintOdds(libraryReport())
}
function targetChange(key,str){
 const s=study;
 s[key]=Number(str);
 if(s.max<s.min)s[key==='min'?'max':'min']=Number(str);
 paintOdds(libraryReport())
}
function testLands(value){
 const r=libraryReport(),n=Math.max(0,Math.min(r.library.length,Number(value)));
 study.adjust=n===r.lands.length?null:n;
 updateOdds(r)
}
function choices(n,selected,label){
 return Array.from({length:n+1},(_,i)=>`<option value="${i}" ${i===selected?'selected':''}>${label(i)}</option>`).join('')
}
function paintOdds(r){
 const s=study,size=r.library.length,target=$('oddsBox');
 if(size<7||r.unknownType.length){
 target.innerHTML='<h2>Land probabilities</h2><p class="space">'+(size<7?'Add at least seven cards to the library to calculate opening odds.':s.loading?'Checking land types…':'Resolve unknown card types to calculate land probabilities.')+'</p>';return
 }
 const maxTurn=Math.min(10,size-7+Number(s.skip));
 if(s.turn>maxTurn){s.turn=0;s.min=2;s.max=4}
 const seen=7+Math.max(0,s.turn-Number(s.skip));

 target.innerHTML=`<h2>Land probabilities</h2>
 <div class="oddsControls"><label>Draw through<select id="turnPick" onchange="landChoice(Number(this.value))">${choices(maxTurn,s.turn,i=>i?'Turn '+i:'Opening hand')}</select></label>
 <label>Min lands<select aria-label="Minimum lands" onchange="targetChange('min',this.value)">${choices(seen,s.min,i=>i)}</select></label>
 <label>Max lands<select aria-label="Maximum lands" onchange="targetChange('max',this.value)">${choices(seen,s.max,i=>i)}</select></label></div>
 <div class="landResult"><strong id="probNum"></strong><div><span id="rangeLabel"></span><small id="diffLabel"></small></div></div>
 <div id="landBars"></div>
 <div class="experiment">
 <div class="spread"><h3>Try a land count</h3><button class="gold tiny" id="landReset" onclick="testLands(${r.lands.length})">Reset to ${r.lands.length}</button></div>
 <div class="adjuster"><button class="ghost" id="lessLand" aria-label="One fewer land" onclick="testLands(Number($('landSlider').value)-1)">−</button>
 <input type="range" min="0" max="${size}" step="1" aria-label="Simulated land count" id="landSlider" oninput="testLands(this.value)">
 <button class="ghost" id="moreLand" aria-label="One more land" onclick="testLands(Number($('landSlider').value)+1)">+</button><output id="simCount" for="landSlider"></output></div>
 <small id="landNote"></small></div>
 <div class="landDrops"><h3>Land drops</h3><small>Chance of having a land to play every turn through the turn shown.</small>
 <div id="drops"></div></div>
 <details class="mathOptions oddsMethod"><summary>How the odds work ${icon('chev',16)}</summary><p>Exact hypergeometric probabilities for a shuffled ${size}-card library. Start with seven cards and draw one per turn${s.skip?', skipping turn one':''}. No mulligans, extra draws, ramp, tutors or extra land plays. Each counted land is assumed playable. The calculation ignores colors and whether lands enter tapped.</p><p>Adjusting the land count replaces nonlands one for one in this calculator. It leaves your deck, curve and test hand unchanged. Differences are in percentage points (pp).</p></details>`;
 updateOdds(r)
}
function updateOdds(r){
 const s=study,N=r.library.length,L=r.lands.length,H=s.adjust??L,draws=7+Math.max(0,s.turn-Number(s.skip));
 const p=landDistribution(N,H,draws),actual=landDistribution(N,L,draws),chance=inRange(p,s.min,s.max),base=inRange(actual,s.min,s.max);
 $('landSlider').value=H;$('lessLand').disabled=H===0;$('moreLand').disabled=H===N;
 $('simCount').textContent=H+' / '+N;
 $('landReset').disabled=H===L;
 $('landNote').textContent=H===L?'Using the listed '+plural(L,'land')+'. Try a change without editing your deck.':'Testing '+plural(H,'land')+' instead of '+L+'. Your list is unchanged.';
 $('probNum').textContent=percent(chance);
 const condition=s.min===s.max?'Exactly '+plural(s.min,'land'):s.max===draws?'At least '+plural(s.min,'land'):s.min===0?'At most '+plural(s.max,'land'):s.min+'–'+s.max+' lands';
 $('rangeLabel').textContent=condition+' in '+draws+' cards';
 $('diffLabel').textContent=H===L?'Expected lands: '+(draws*L/N).toFixed(2):deltaOdds(chance,base)+' vs. list ('+percent(base)+')';
 const peak=Math.max(...p);
 $('landBars').innerHTML=p.map((v,k)=>`<div class="oddsRow ${k>=s.min&&k<=s.max?'insideRange':''}"><span>${k}</span><div><i style="width:${100*v/peak}%"></i></div><span>${percent(v)}</span></div>`).join('');
 const turns=[2,3,4,5,6].filter(k=>7+k-Number(s.skip)<=N);
 $('drops').innerHTML=turns.length?`<table><thead><tr><th>Through</th><th>Listed · ${L}</th>${H===L?'':'<th>Test · '+H+'</th>'}</tr></thead><tbody>${turns.map(k=>`<tr><td>Turn ${k}</td><td>${percent(landDrop(N,L,k,!s.skip))}</td>${H===L?'':'<td class="gold">'+percent(landDrop(N,H,k,!s.skip))+'</td>'}</tr>`).join('')}</tbody></table>`:'<small>More cards are needed to draw through turn two.</small>'
}
