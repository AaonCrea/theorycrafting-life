'use strict';
function switchStudy(colors){
 study.viewColors=colors;
 showAnalysis()
}
function studySwitch(s){
 return `<div class="viewtabs studyViews"><button type="button" aria-pressed="${!s.viewColors}" class="${s.viewColors?'':'selected'}" onclick="switchStudy(false)">Curve &amp; lands</button><button type="button" aria-pressed="${s.viewColors}" class="${s.viewColors?'selected':''}" onclick="switchStudy(true)">Mana colors</button></div>`
}
function analyzeColors(r){
 const commanders=r.excluded.map(n=>({n,...metrics.get(nameKey(n)),commander:true}));
 return colorReport(r,commanders,study.color)
}
function colorSelect(key,label,selected){
 return `<label>${label}<span class="symbolSelect">${manaText('{'+selected+'}')}${'<select aria-label="'+label+'" onchange="setColorTool(\''+key+'\',this.value)">' +
 [...sourceKeys].map(k=>`<option value="${k}" ${k===selected?'selected':''}>${colorWords[k]}</option>`).join('')}</select></span></label>`
}
function setColorTool(k,v,focusKey=k){
 const c=study.color;
 c[k]=v;
 const r=libraryReport();
 paintColorStudy(r,focusKey)
}
function chip(k){return manaText('{'+k+'}')}
function sourceLabel(s){return s?[...s].map(chip).join(''):'—'}
function paintColorStudy(r,focusKey){
 const s=study,c=s.color,m=analyzeColors(r),host=$('colorStudy');
 if(!host)return;
 if(s.loading){
  host.innerHTML='<div role="status" class="labCard colorLoad"><h2>Mana colors</h2><p>Checking costs and mana abilities for the listed cards…</p></div>';
  return
 }
 const best=m.rows.filter(row=>row.pips).sort((a,b)=>b.pips-a.pips);
 if(!c.a){c.a=best[0]?.k||m.rows.find(row=>row.sources.length)?.k||'G';c.b=best[1]?.k||c.a}
 const maxTurn=Math.min(10,Math.max(0,m.N-7+Number(s.skip)));
 c.turn=Math.min(maxTurn,c.turn);
 const seen=7+Math.max(0,c.turn-Number(s.skip));
 const valid=m.N>=7&&!m.unknownLands;
 const names=[...new Set(m.unknown.map(x=>x.n))];
 const period=c.turn?'Turn '+c.turn:'Opening hand';
 const oddsHeading=c.need===1?'at least one source':'at least '+c.need+' sources';
 const activeRow=m.rows.find(row=>row.k===c.selected);
 const warn=names.length||m.unknownLands?`<div class="hint warn stack tight long"><span>${m.unknownLands?'Some land abilities or types are unknown. Source odds are paused.':'Some costs are missing. Demand includes known costs only.'}</span><small>${names.map(esc).join(', ')}${m.identityMissing?' Check the listed commander for identity-based lands.':''}</small>${btn('Retry lookup','retryMetrics()','gold')}</div>`:'';
 const choice=(key,title)=>`<label class="check"><input id="cf-${key}" type="checkbox" ${c[key]?'checked':''} onchange="setColorTool('${key}',this.checked)">${title}</label>`;
 const colorRows=m.rows.filter(row=>row.k!=='C'||row.pips||row.sources.length||row.conditional.length);
 const chart=colorRows.map(row=>{
  const {k,pips,sources}=row,odds=valid?atLeastSources(m.N,sources.length,seen,c.need):null;
  const tone=colors[k]||'#cacbd1';
  const label=colorWords[k];
  return `<button class="manaRow" type="button" aria-expanded="${k===c.selected}" aria-label="${label}, ${pips} symbols, ${sources.length} lands, ${odds===null?'odds unavailable':percent(odds)}" style="--tone:${tone}" onclick="toggleColor('${k}')"><span class="colorName">${chip(k)}${label}</span>
  <span class="meterNumber">${pips}<i><b style="width:${100*pips/Math.max(1,m.fixed)}%"></b></i></span>
  <span class="meterNumber">${sources.length}<i><b style="width:${100*sources.length/Math.max(1,m.lands.length)}%"></b></i></span>
  <span class="colorOdds">${percent(odds)}</span>${icon('chev',15)}</button>`
 }).join('');
 const base=`<article class="labCard balanceBox"><h2>Mana balance</h2>
 <p class="colorCaption">Compare the symbols in your spells with the lands that produce each color.</p>
 <div class="split colorFields"><label>Draw through<select id="cf-turn" ${m.N<7?'disabled':''} onchange="setColorTool('turn',Number(this.value))">${choices(maxTurn,c.turn,i=>i?'Turn '+i:'Opening hand')}</select></label>
 <label>Sources needed<select id="cf-need" onchange="setColorTool('need',Number(this.value))">${[1,2,3,4].map(x=>`<option ${c.need===x?'selected':''} value="${x}">At least ${x}</option>`).join('')}</select></label></div>
 <div class="tableHead manaRow"><span>Mana</span><span>Symbols</span><span>Lands</span><span>Odds</span></div>
 ${chart}
 <div class="colorKey"><small>${valid?`Each row shows the chance of drawing ${oddsHeading} for that mana type in ${seen} cards. `:(m.N<7?'At least seven cards are needed for draw odds. ':'')}Tap a row to inspect the cards.</small></div>
 <div class="colorChecks">${choice('includeCmd','Include commander costs')}${choice('conditional','Include conditional sources ('+m.conditional.length+')')}</div>
 <small>${c.conditional?'Optimistic estimate. Assumes every listed mana restriction can be met.':'Only direct abilities count. A restricted land can still count for its unrestricted mana.'}</small>
 </article>`;
 const sources=m.lands.map(l=>l.source),prob=valid?pairChance(m.N,sources,c.a,c.b,seen):null;
 const freq=k=>sources.filter(v=>v.includes(k)).length;
 const shared=sources.filter(v=>v.includes(c.a)&&v.includes(c.b)).length;
 const pairInfo=c.a===c.b?plural(freq(c.a),'land')+' can produce '+colorWords[c.a].toLowerCase()+' mana.':freq(c.a)+' '+colorWords[c.a].toLowerCase()+' sources · '+freq(c.b)+' '+colorWords[c.b].toLowerCase()+' sources · '+shared+' shared';
 const journey=[...new Set([0,1,2,3,4,5,6,c.turn])].filter(i=>i<=maxTurn).sort((a,b)=>a-b);
 const pair=`<article class="labCard pairBox"><h2>Two mana symbols</h2>
 <p class="colorCaption">Pick two colors or choose the same one twice. Each symbol needs its own land.</p>
 <div class="split colorFields">${colorSelect('a','First symbol',c.a)}${colorSelect('b','Second symbol',c.b)}</div>
 <div class="pairResult"><div><small>${period} · ${valid?seen+' cards seen':'Odds unavailable'}</small><strong>${percent(prob)}</strong></div><div class="pairSymbols">${chip(c.a)}${chip(c.b)}</div></div>
 <p class="colorCaption">${pairInfo}</p>
 ${valid?`<div class="pairTimeline">${journey.map(t=>{
 const q=pairChance(m.N,sources,c.a,c.b,7+Math.max(0,t-Number(s.skip)));
 return `<button type="button" class="pairStep" id="cf-step${t}" aria-pressed="${c.turn===t}" onclick="setColorTool('turn',${t},'step${t}')"><span>${t?'Turn '+t:'Opening'}</span><i><b style="width:${100*q}%"></b></i><span>${percent(q)}</span></button>`
 }).join('')}</div>`:''}
 <small>Odds measure lands drawn. Tapped lands, play limits and other costs can delay casting.</small></article>`;
 host.innerHTML=warn+`<div class="colorGrid"><section>${base}<div id="colorDetail"></div></section><section>${pair}</section></div>
 <article class="labCard audit"><h2>Source breakdown</h2>
 <p class="colorCaption">Using ${m.lands.length} lands from the listed deck. Changes to the land-count slider only apply to Curve &amp; lands.</p>
 ${auditGroup('Lands with conditional mana',m.conditional,'extra','These additional symbols depend on restrictions, extra costs or other cards. Check the rules text before relying on them.')}
 ${auditGroup('Lands without a counted source',m.excluded,'excluded','This includes lands that search for another card. Their indirect access is excluded.')}
 ${auditGroup('Spells with flexible costs',m.flex,'flex','Hybrid and Phyrexian symbols have alternative payments. Only their fixed symbols contribute to demand.')}
 <details class="mathOptions oddsMethod"><summary>How colors are counted ${icon('chev',16)}</summary>
 <p>Symbol bars show each share of the ${m.fixed} fixed mana symbols. A second red symbol adds a second count. Colorless means an explicit {C} requirement. Generic costs such as {2}, X and ability costs are excluded. Split cards count both halves. Other spells use their front cost.</p>
 <p>Land bars show the share of ${m.lands.length} lands able to produce each type. A dual counts once in each relevant row, so land shares can add up to more than 100%. The two-symbol test requires distinct lands. Direct sources are estimated from Scryfall text and land types. Conditional mode adds other listed production. Commander-dependent lands use the commander’s color identity.</p>
 <p>Odds use a shuffled ${m.N}-card library, a seven-card hand and one draw per turn${s.skip?', skipping turn one':''}. Commanders stay outside the library. No mulligans, extra draws, mana rocks, creatures, fetch effects, land timing or mana from other spells are simulated.</p></details>
 </article>`;
 if(activeRow)renderColorDetail(activeRow,m);
 if(focusKey)$('cf-'+focusKey)?.focus({preventScroll:true})
}
function toggleColor(k){
 const c=study.color;
 c.selected=c.selected===k?'':k;
 const m=analyzeColors(libraryReport());
 document.querySelectorAll('button.manaRow').forEach((el,i)=>el.setAttribute('aria-expanded',sourceKeys[i]===c.selected));
 if(!c.selected){$('colorDetail').replaceChildren();return}
 renderColorDetail(m.rows.find(row=>row.k===k),m);
 $('colorDetail').scrollIntoView({block:'nearest'})
}
function renderColorDetail(row,m){
 const {k,costs,sources,pips}=row;
 $('colorDetail').innerHTML=`<article class="labCard inspectColor"><div class="spread"><h2>${chip(k)} ${colorWords[k]}</h2><button class="icon" aria-label="Close color breakdown" onclick="toggleColor('${k}')">${icon('close')}</button></div>
 <p class="colorCaption">${m.fixed?percent(pips/m.fixed):'—'} of fixed mana symbols · ${m.lands.length?percent(sources.length/m.lands.length):'—'} of lands</p>
 ${auditGroup('Lands producing '+colorWords[k].toLowerCase(),sources,'source','',true)}
 ${auditGroup('Cards requiring '+colorWords[k].toLowerCase(),costs,'cost','',true)}</article>`
}
function auditGroup(label,cards,kind,note,open=false){
 const rows=groupCards(cards).map(g=>{
 const c=g.copies[0],mark=kind==='extra'?sourceLabel(c.extra):kind==='source'?sourceLabel(c.source):kind==='excluded'?'':manaText(c.cost);
 const tag=c.commander?'Commander':kind==='source'&&c.extra?.includes(study.color.selected)?'Conditional':'';
 return `<button type="button" class="colorCard" onclick="${c.commander?'foundCard(this.dataset.card)':(study.draft?'wantDetails':'detail')+"('"+c.id+"')"}" data-card="${esc(c.n)}"><span class="qty">${g.copies.length}×</span><span class="namepart">${esc(c.n)}${tag?'<small>'+tag+'</small>':''}</span><span class="costRun">${mark}</span>${icon('chev',14)}</button>`
 }).join('');
 return `<details class="mathOptions auditGroup" ${open&&cards.length?'open':''}><summary>${label} (${cards.length}) ${icon('chev',15)}</summary>${note?'<p>'+note+'</p>':''}${rows||'<small>No matching cards.</small>'}</details>`
}
