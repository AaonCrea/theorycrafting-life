'use strict';
// Compare small greyscale previews, allowing for exposure shifts on the empty mat.
function frameDelta(a,b){
 let changed=0,mean=0;
 for(let i=0;i<a.length;i++)mean+=a[i]-b[i];
 const offset=Math.max(-32,Math.min(32,mean/a.length));
 for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i]-offset)>24)changed++;
 return changed/a.length
}
class CardGate{
 constructor(empty){
  this.empty=empty;this.locked=false;this.clearAt=null;this.anchor=null
 }
 next(frame,now){
  const distance=frameDelta(this.empty,frame);
  if(this.locked){
   if(distance<.065){
    this.clearAt??=now;
    if(now-this.clearAt>=110){this.locked=false;this.clearAt=null}
   }else this.clearAt=null;
   return this.locked?'remove':'ready'
  }
  if(distance<.14){this.anchor=null;return 'ready'}
  if(!this.anchor||frameDelta(frame,this.anchor)>.055){
   this.anchor=frame;this.since=now;return 'steady'
  }
  if(now-this.since<550)return 'steady';
  this.locked=true;this.anchor=null;return 'capture'
 }
}
function scanFeedback(){
 const AC=window.AudioContext||window.webkitAudioContext,canBuzz=typeof navigator.vibrate==='function';
 let prefs={},audio;
 try{prefs=JSON.parse(localStorage.getItem('deckforge.signals'))||{}}catch{}
 const options={sound:!!AC&&prefs.sound!==false,buzz:canBuzz&&prefs.buzz===true};
 const report=message=>{if($('signalHelp'))$('signalHelp').textContent=message};
 function unlock(){
  if(!options.sound)return;
  try{
   if(!audio||audio.state==='closed')audio=new AC();
   if(audio.state!=='running')audio.resume().catch(()=>report('Sound is blocked. Tap Test to enable it.'))
  }catch{report('Audio unavailable. Use vibration or watch the status.')}
 }
 function signal(ok=true){
  if(options.buzz)try{
   if(!navigator.vibrate(ok?110:[65,90,65]))report('Vibration is blocked on this device.')
  }catch{report('Vibration unavailable.')}
  if(!options.sound)return;
  unlock();
  if(!audio)return;
  const ctx=audio;
  const play=()=>{
   if(ctx.state!=='running'||!options.sound)return;
   for(const delay of ok?[0]:[0,.17]){
    const tone=ctx.createOscillator(),volume=ctx.createGain(),a=ctx.currentTime+delay;
    tone.type='sine';tone.frequency.value=ok?1240:410;
    volume.gain.setValueAtTime(0,a);volume.gain.linearRampToValueAtTime(.24,a+.009);
    volume.gain.exponentialRampToValueAtTime(.0001,a+(ok?.29:.13));
    tone.connect(volume);volume.connect(ctx.destination);tone.start(a);tone.stop(a+.32);
    tone.onended=()=>{tone.disconnect();volume.disconnect()}
   }
  };
  if(ctx.state==='running')play();
  else ctx.resume().then(play).catch(()=>report('Tap Test to enable sound.'))
 }
 function controls(){
  return '<div class="feedback"><label><input type="checkbox" id="scanChime" '+(options.sound?'checked ':'')+(AC?'':'disabled')+'>Chime</label><label><input type="checkbox" id="scanBuzz" '+(options.buzz?'checked ':'')+(canBuzz?'':'disabled')+'>Vibrate</label><button id="signalTest" type="button" class="gold">Test</button></div><small id="signalHelp" role="status"></small>'
 }
 function bind(){
  const update=()=>{
   options.sound=$('scanChime').checked;options.buzz=$('scanBuzz').checked;
   const off=!options.sound&&!options.buzz;
   $('signalTest').disabled=off;
   report(off?'Visual feedback only.':!canBuzz?'Vibration unavailable in this browser.':!AC?'Sound unavailable in this browser.':'')
  };
  $('scanChime').onchange=$('scanBuzz').onchange=()=>{
   update();unlock();
   try{localStorage.setItem('deckforge.signals',JSON.stringify(options))}catch{}
  };
  $('signalTest').onclick=()=>signal();
  update()
 }
 return {controls,bind,unlock,signal,close:()=>{if(audio)audio.close().catch(()=>{})}}
}
// Store review metadata, never the captured photo. Sample and personal batches are separate.
function batchItem(card,warn){
 const {name,set,set_name,collector_number,oracle_id,type_line,prices,finishes}=card;
 const img=(card.image_uris||card.card_faces?.[0]?.image_uris)?.normal;
 const data={savedDate:card.savedDate,name,set,set_name,collector_number,oracle_id,type_line:card.card_faces?.[0]?.type_line||type_line,prices,finishes,image_uris:{normal:img}};
 return {data,warn,qty:1,f:batchFinishes(data)[0]}
}
function batchFinishes(data){
 const list=(data.finishes||[]).map(f=>({nonfoil:'Regular',foil:'Foil',etched:'Etched'})[f]).filter(Boolean);
 return list.length?list:['Regular']
}
function scanBatch(key){
 let list=[],previous=null;
 const durable=key+'.saved';
 try{previous=localStorage.getItem(durable)}catch{}
 try{
  const saved=JSON.parse(previous||sessionStorage.getItem(key));
  if(Array.isArray(saved)&&saved.every(x=>x?.data?.name&&typeof x.data.set==='string'&&typeof x.data.collector_number==='string'&&batchFinishes(x.data).includes(x.f)&&Number.isInteger(x.qty)&&x.qty>=1&&x.qty<=100))list=saved
 }catch{}
 function current(){
  try{return localStorage.getItem(durable)===previous}catch{return true}
 }
 function save(){
  if(!current())return false;
  const payload=list.length?JSON.stringify(list):null;
  try{
   if(payload)localStorage.setItem(durable,payload);else localStorage.removeItem(durable);
   previous=payload;
   try{sessionStorage.removeItem(key)}catch{}
   return true
  }catch{
   try{if(payload)sessionStorage.setItem(key,payload);else sessionStorage.removeItem(key)}catch{}
   return false
  }
 }
 if(list.length&&!previous)save();
 return {list,save,current}
}
