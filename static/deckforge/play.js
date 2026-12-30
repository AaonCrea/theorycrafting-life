'use strict';
const seatTints=['#ff8273','#70baff','#8bddae','#e3a0ff','#ffc369','#83dfdf'];
const playerStats=['Poison','Energy','Experience','Rad','Tickets'];
const playKey='deckforge.play.v1';
function freshPod(count=4,life=40,prev=[]){
 return {life,turn:1,current:0,monarch:-1,initiative:-1,seats:Array.from({length:count},(_,i)=>({
  name:prev[i]?.name||'Player '+(i+1),cmd:prev[i]?.cmd||'',partner:prev[i]?.partner||'',life,
  background:prev[i]?.background||'commander',brightness:prev[i]?.brightness??72,frame:prev[i]?.frame??50,out:false,casts:[0,0],hits:{},stats:playerStats.map(n=>[n,0])
 }))}
}
function dangerFor(p){
 return [p.life<=0?'0 life':'',p.stats[0][1]>=10?'10+ poison':'',Object.values(p.hits).some(n=>n>=21)?'21+ commander':''].filter(Boolean)
}
function commanderHit(p,source,change,life){
 const old=p.hits[source]||0;
 const next=Math.max(0,old+change);
 p.hits[source]=next;
 if(life)p.life-=next-old
}
function advancePod(g){
 const n=g.seats.length;
 for(let j=1;j<=n;j++){
  const i=(g.current+j)%n;
  if(!g.seats[i].out){g.current=i;g.turn++;return}
 }
}
let firstTable=true,pod=freshPod(),playLog=[],flipBoard=false,playSaved=true;
try{
 const saved=JSON.parse(localStorage.getItem(playKey));
 if(saved?.pod?.seats?.length>=2&&saved.pod.seats.length<=6&&Array.isArray(saved.log)){
  firstTable=false;pod=saved.pod;playLog=saved.log;flipBoard=!!saved.flip
 }
}catch{}
function savePod(){
 try{
  localStorage.setItem(playKey,JSON.stringify({pod,log:playLog,flip:flipBoard}));playSaved=true
 }catch{playSaved=false}
}
function changePod(label,fn){
 playLog.push({label,before:structuredClone(pod)});playLog=playLog.slice(-60);
 fn();savePod();showPlay()
}
function undoPlay(){
 const step=playLog.pop();if(!step)return;
 pod=step.before;savePod();showPlay();toast('Undid '+step.label)
}
const seatName=i=>esc(pod.seats[i].name);
function signed(n){return (n>0?'+':'')+n}
function tapLife(i,n){
 const p=pod.seats[i];
 changePod(p.name+' · '+signed(n)+' life',()=>{p.life+=n})
}
function nextSeat(){
 changePod('Turn '+pod.turn+' ended',()=>advancePod(pod))
}
function showPlay(){
 if(firstTable){
  firstTable=false;
  if(mode==='sample')pod.seats.forEach((p,i)=>{p.cmd=db.decks[i]?.cmd||''})
 }
 const previous=main.querySelectorAll('.seat .artLayer');
 const seats=pod.seats,n=seats.length;
 main.innerHTML=`<section class="playArea">
 <div class="playTop"><div><h1>Play</h1><small>${n} players · ${pod.life} life</small></div>
 <div class="row">${btn(icon('history')+'Log','playHistory()')}${btn(icon('plus')+'New game','setupPod()','primary')}</div></div>
 ${playSaved?'':'<p class="hint warn">Browser storage is full or unavailable. This game will not be saved.</p>'}
 <div class="turnLine"><div class="row"><span class="turnNo">Turn ${pod.turn}</span><b class="ell">${seatName(pod.current)}</b></div>${btn('Next turn '+icon('chev',16),'nextSeat()','gold')}</div>
 <div class="podBoard size${n}">${seats.map((p,i)=>{
  const lead=i===pod.current,warning=dangerFor(p),high=Math.max(0,...Object.values(p.hits));
  const badges=[pod.monarch===i?'Monarch':'',pod.initiative===i?'Initiative':'',...p.stats.slice(1).filter(a=>a[1]).map(([k,v])=>k+' '+v),p.casts[0]?'Tax +'+p.casts[0]*2:'',p.casts[1]?'Partner +'+p.casts[1]*2:''].filter(Boolean);
  return `<article class="seat ${p.out?'seatOut':''} ${lead?'lead':''} ${flipBoard&&i<Math.floor(n/2)?'flipped':''}" style="--seat:${seatTints[i]}">
   <div class="artLayer" aria-hidden="true"></div>
   <button class="seatHead" onclick="editSeat(${i})" aria-label="Edit ${seatName(i)}"><span class="seatDot">${i+1}</span><span class="ell">${seatName(i)}</span>${icon('edit',15)}</button>
   ${p.cmd?`<div class="seatCmd ell">${esc(p.cmd)}</div>`:''}
   <div class="lifeLine"><button aria-label="Lose 1 life for ${seatName(i)}" onclick="tapLife(${i},-1)">−</button>
   <button class="lifeNum" ${String(p.life).length>=5?"data-huge":String(p.life).length>=3?"data-long":""} aria-label="${seatName(i)} life ${p.life}. Change life" onclick="lifeDialog(${i})">${p.life}</button>
   <button aria-label="Gain 1 life for ${seatName(i)}" onclick="tapLife(${i},1)">+</button></div>
   ${p.out||warning.length?`<button class="seatAlert" onclick="editSeat(${i})">${p.out?'Out of game':warning.join(' · ')}</button>`:''}
   ${badges.length?`<button class="seatMarks" onclick="counterDialog(${i})">${esc(badges.join(' · '))}</button>`:''}
   <div class="seatTools"><button aria-label="Commander damage for ${seatName(i)}" onclick="damageDialog(${i})">${icon('swords',16)}<span>Damage</span> ${high}</button><button aria-label="Counters for ${seatName(i)}" onclick="counterDialog(${i})">${icon('poison',16)}<span>Poison</span> ${p.stats[0][1]}</button><button aria-label="Counters and commander tax for ${seatName(i)}" onclick="counterDialog(${i})">${icon('more',20)}</button></div>
  </article>`
 }).join('')}</div>
 <div class="playBar"><button onclick="undoPlay()" ${playLog.length?'':'disabled'}>${icon('undo')}Undo</button>
 <button onclick="diceDialog()">${icon('dice')}Dice</button><button aria-pressed="${flipBoard}" onclick="flipBoard=!flipBoard;savePod();showPlay()">${icon('flip')}Flip</button>
 <button onclick="tableMode()">${icon('expand')}${document.body.classList.contains('tableMode')?'Exit':'Table'}</button></div>
 <small class="playTip">Tap a player’s name to set commander art. Tap life for larger changes or ••• for counters and tax.</small></section>`;
 drawSeatArt(previous)
}
let podLock=null,lockPending=false;
async function syncTableLock(){
 const shown=()=>!document.hidden&&document.body.classList.contains('tableMode');
 if(!shown()){
  if(podLock){podLock.release().catch(()=>{});podLock=null}
  return
 }
 if(!navigator.wakeLock||podLock||lockPending)return;
 lockPending=true;
 try{
  const lock=await navigator.wakeLock.request('screen');
  if(!shown()){await lock.release();return}
  podLock=lock;lock.addEventListener('release',()=>{if(podLock===lock)podLock=null})
 }catch{}finally{lockPending=false}
}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',syncTableLock);
function tableMode(){
 document.body.classList.toggle('tableMode');syncTableLock();showPlay();window.scrollTo(0,0)
}
function lifeDialog(i){
 const p=pod.seats[i];
 modal(seatName(i)+' · '+p.life+' life',`<div class="lifeJumps">${[-10,-5,5,10].map(k=>btn(signed(k),'dialog.close();tapLife('+i+','+k+')')).join('')}</div>
 <label>Amount<input name="amt" type="number" inputmode="numeric" value="1" min="1" max="99999" required></label>
 <div class="split"><button class="danger" type="submit" id="loseLife">Lose life</button><button class="primary">Gain life</button></div>`);
 $('form').onsubmit=e=>{e.preventDefault();const val=Number($('form').elements.amt.value);dialog.close();tapLife(i,e.submitter?.id==='loseLife'?-val:val)}
}
function damageDialog(i){
 const p=pod.seats[i],sources=pod.seats.flatMap((seat,j)=>[0,...(seat.partner?[1]:[])].map(k=>({key:j+'-'+k,owner:j,n:k?seat.partner:seat.cmd||seat.name,sub:k?'Partner':seat.cmd?seat.name:'Commander'})));
 const first=sources.findIndex(s=>s.owner!==i);
 modal('Damage to '+seatName(i),`<p>Combat damage received from each commander. The board shows the highest individual total.</p>
 <div class="hitList">${sources.map((s,j)=>`<label style="--seat:${seatTints[s.owner]}"><input type="radio" name="src" value="${j}" ${j===first?'checked':''}><span>${esc(s.n)}<small>${esc(s.sub)}${s.owner===i?' · own card':''}</small></span><b>${p.hits[s.key]||0} / 21</b></label>`).join('')}</div>
 <label>Damage amount<input name="amt" type="number" inputmode="numeric" value="1" min="1" max="9999" required></label>
 <label class="check"><input name="life" type="checkbox" checked>Update life total too</label>
 <div class="split"><button class="ghost" id="correctHit">Subtract</button><button class="primary">Add damage</button></div>`);
 $('form').onsubmit=e=>{
  e.preventDefault();const f=new FormData(e.target),s=sources[Number(f.get('src'))],delta=Number(f.get('amt'))*(e.submitter?.id==='correctHit'?-1:1);
  if(delta<0&&-delta>(p.hits[s.key]||0))return err('Cannot subtract more damage than recorded.');
  dialog.close();changePod(p.name+' · '+signed(delta)+' commander damage from '+s.n,()=>commanderHit(p,s.key,delta,f.has('life')))
 }
}
function playerStep(label,n,sub,handler){
 return `<div class="playerStep"><span class="long">${esc(label)}${sub?'<small>'+esc(sub)+'</small>':''}</span><button type="button" aria-label="Decrease ${esc(label)}" onclick="${handler}(-1)" ${n?'':'disabled'}>−</button><strong>${n}</strong><button type="button" aria-label="Increase ${esc(label)}" onclick="${handler}(1)">+</button></div>`
}
function counterDialog(i,keep=false){
 const p=pod.seats[i],scroll=keep?dialog.scrollTop:0;
 modal(seatName(i)+' · Counters',`<div class="playerSteps">${p.stats.map(([k,n],j)=>playerStep(k,n,j===0?'Warning at 10':'','stepCounter('+i+','+j+',false)')).join('')}</div>
 <div class="addMark"><input name="title" aria-label="New counter" maxlength="32" placeholder="Custom counter"><button class="ghost">Add</button></div>
 <hr><h3>Command zone casts</h3><div class="playerSteps">${p.casts.map((n,j)=>j&&!p.partner?'':playerStep((j?p.partner:p.cmd)||'Commander',n,'Next tax +'+(n*2),'stepCounter('+i+','+j+',true)')).join('')}</div>
 <div class="split">${['monarch','initiative'].map(k=>btn((pod[k]===i?'✓ ':'')+(k==='monarch'?'Monarch':'Initiative'),"takeRole("+i+",'"+k+"')",pod[k]===i?'primary':'ghost')).join('')}</div>
 ${btn('Done','dialog.close()','gold')}`,f=>{
  const title=f.get('title').trim();
  if(!title||p.stats.some(([s])=>s.toLowerCase()===title.toLowerCase()))return err('Enter a new counter name.');
  changePod(p.name+' · added '+title,()=>p.stats.push([title,0]));counterDialog(i,true)
 });
 dialog.scrollTop=scroll
}
function stepCounter(i,j,cast){
 return delta=>{
  const p=pod.seats[i];
  changePod(p.name+' · '+signed(delta)+' '+(cast?(j?'partner casts':'commander casts'):p.stats[j][0]),()=>{
   if(cast)p.casts[j]=Math.max(0,p.casts[j]+delta);else p.stats[j][1]=Math.max(0,p.stats[j][1]+delta)
  });counterDialog(i,true)
 }
}
function takeRole(i,k){
 changePod(pod.seats[i].name+' · '+k,()=>{pod[k]=pod[k]===i?-1:i});counterDialog(i,true)
}


function editSeat(i){
 const p=pod.seats[i],list=[...db.decks,...db.theories];
 modal('Player '+(i+1),`<label>Player name<input name="name" value="${esc(p.name)}" required maxlength="30"></label>
 ${list.length?`<label>Choose a deck<select id="useDeck"><option value="">Choose a deck</option>${list.map((d,j)=>`<option value="${j}">${esc(d.n)}${d.items?' · Theory':''}</option>`).join('')}</select></label>`:''}
 <datalist id="commanderNames"></datalist><label>Commander<input list="commanderNames" autocomplete="off" name="cmd" value="${esc(p.cmd)}" placeholder="Commander name" maxlength="140"></label>
 <label>Partner or second commander<input list="commanderNames" autocomplete="off" name="partner" value="${esc(p.partner)}" placeholder="Optional" maxlength="140"></label>
 ${portraitControls(p,i)}
 <small>Changing a name keeps this seat’s damage and cast counts.</small>
 <label class="check"><input type="checkbox" name="out" ${p.out?'checked':''}>Out of game · skip turns</label>
 <label class="check"><input type="checkbox" name="current" ${pod.current===i?'checked':''}>Active player</label>
 <div class="saveSeat"><button class="primary">Save player</button></div>`,f=>{
  const name=f.get('name').trim(),partner=f.get('partner').trim();
  if(!name)return err('Enter a name.');
  if(!partner&&(p.casts[1]||pod.seats.some(s=>s.hits[i+'-1'])))return err('Keep the partner name while it has casts or damage.');
  if(f.has('out')&&pod.seats.every((s,j)=>j===i||s.out))return err('Keep one player in the game.');
  dialog.close();
  changePod('Edited '+p.name,()=>{
   const background=f.get('background');
   Object.assign(p,{name,partner,cmd:f.get('cmd').trim(),out:f.has('out'),background:background==='partner'&&!partner?'commander':background,brightness:+f.get('brightness'),frame:+f.get('frame')});
   if(!p.out&&f.has('current'))pod.current=i;
   if(p.out&&pod.current===i)advancePod(pod)
  })
 });
 const preview=wirePortrait();
 if($('useDeck'))$('useDeck').onchange=e=>{if(e.target.value!==''){
  $('form').elements.cmd.value=list[Number(e.target.value)].cmd;
  if($('artKind').value==='partner')$('artKind').value='commander';
  preview()
 }}
}
function setupPod(){
 modal('New game',`<div class="split"><label>Players<select name="count" id="podCount">${[2,3,4,5,6].map(n=>`<option ${n===pod.seats.length?'selected':''}>${n}</option>`).join('')}</select></label><label>Starting life<input type="number" name="hp" min="1" max="999" required value="${pod.life}"></label></div>
 <div id="seatNames" class="stack tight">${Array.from({length:6},(_,i)=>`<div class="seatInput" style="--seat:${seatTints[i]}"><span class="seatDot">${i+1}</span><input name="p${i}" aria-label="Name for player ${i+1}" maxlength="30" value="${esc(pod.seats[i]?.name||'Player '+(i+1))}">${setupDeckList(i)}</div>`).join('')}</div>
 <label>First player<select id="firstPlayer" name="first"></select></label>
 <label class="check"><input name="art" type="checkbox" checked>Use commander art for new deck selections</label>
 <p>Resets totals and the turn log. Tap a player’s name during play to change art or add a partner.</p>
 <button class="primary">Start new game</button>`,f=>{
  const n=Number(f.get('count')),next=freshPod(n,Number(f.get('hp')),pod.seats);
  next.seats.forEach((p,i)=>{
   p.name=f.get('p'+i).trim()||'Player '+(i+1);
   if($('seatDeck'+i).value!=='keep'){
    p.cmd=chooseSeatDeck(i);p.frame=50;p.partner='';p.background=f.has('art')?'commander':'color'
   }
  });
  next.current=f.get('first')==='random'?Math.floor(Math.random()*n):Number(f.get('first'));
  pod=next;playLog=[];dialog.close();savePod();showPlay()
 });
 function names(){
  const n=Number($('podCount').value),prev=$('firstPlayer').value;
  const rows=[...$('seatNames').children];
  rows.forEach((r,i)=>r.hidden=i>=n);
  $('firstPlayer').innerHTML=rows.slice(0,n).map((r,i)=>`<option value="${i}">${esc(r.querySelector('input').value||'Player '+(i+1))}</option>`).join('')+'<option value="random">Random</option>';
  if(prev==='random'||Number(prev)<n)$('firstPlayer').value=prev||'0'
 }
 $('podCount').onchange=names;$('seatNames').oninput=names;names()
}
function playHistory(){
 modal('Game log',`<small>Last 60 changes · newest first</small>${playLog.length?[...playLog].reverse().map(e=>`<p class="long"><span class="gold">T${e.before.turn}</span> &nbsp; ${esc(e.label)}</p>`).join(''):'<p>No changes this game.</p>'}`)
}
function diceDialog(){
 modal('Dice & coin',`<output id="rollFace" aria-live="polite">—</output><div class="rollKeys">${[2,4,6,8,10,12,20,100].map(n=>btn(n===2?'Flip coin':'D'+n,'rollDie('+n+')')).join('')}</div>`)
}
function rollDie(n){
 const value=1+Math.floor(Math.random()*n);
 $('rollFace').textContent=n===2?(value===1?'Heads':'Tails'):'D'+n+' · '+value
}
