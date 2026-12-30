'use strict';
// Probability of exactly k lands among n cards drawn without replacement.
// Entry k receives the two disjoint paths: draw a land from k-1 or a nonland from k.
function landDistribution(size,lands,n){
 if(![size,lands,n].every(Number.isInteger)||size<0||lands<0||lands>size||n<0||n>size)throw RangeError('Invalid library or draw count');
 let p=[1];
 for(let i=0;i<n;i++){
  const next=Array(i+2).fill(0);
  for(let k=0;k<p.length;k++){
   if(!p[k])continue;
   const hit=(lands-k)/(size-i);
   next[k]+=p[k]*(1-hit);
   next[k+1]+=p[k]*hit
  }
  p=next
 }
 return p
}
const inRange=(p,low,high=p.length-1)=>p.slice(low,high+1).reduce((a,b)=>a+b,0);
function landDrop(size,lands,turn,drawOnOne=true){
 const drawn=7+turn-(drawOnOne?0:1);
 return drawn>size?null:inRange(landDistribution(size,lands,drawn),turn)
}
function dealSeven(cards,rng=Math.random){
 if(cards.length<7)return [];
 const deck=cards.slice();
 for(let i=0;i<7;i++){
  const j=i+Math.floor(rng()*(deck.length-i));
  [deck[i],deck[j]]=[deck[j],deck[i]]
 }
 return deck.slice(0,7)
}
function summarizeLibrary(cards,commander,partner='',countBacks=false){
 const library=[],bins=Array.from({length:8},()=>[]),unknownType=[],unknownValue=[],lands=[],alternates=[];
 const excluded=[];
 let removed=false,other=false,totalMana=0,known=0;
 for(const c of cards){
  const key=nameKey(c.n);
  if(!removed&&key===nameKey(commander)){removed=true;excluded.push(c.n);continue}
  if(!other&&partner&&key===partner){other=true;excluded.push(c.n);continue}
  if(c.backLand)alternates.push(c);
  const land=c.frontLand===true||(countBacks&&c.backLand);
  const row={...c,land:!!land};
  library.push(row);
  if(land){lands.push(row);continue}
  if(c.frontLand==null){unknownType.push(row);continue}
  if(!Number.isFinite(c.value)||c.value<0){unknownValue.push(row);continue}
  bins[Math.min(7,Math.floor(c.value))].push(row);
  totalMana+=c.value;known++
 }
 return {library,bins,lands,alternates,unknownType,unknownValue,known,average:known?totalMana/known:null,removed,other,excluded}
}
