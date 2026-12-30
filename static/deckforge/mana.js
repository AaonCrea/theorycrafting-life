'use strict';
// These are mana symbols, not the color identity of the card.
const sourceKeys='WUBRGC';
const basics={Plains:'W',Island:'U',Swamp:'B',Mountain:'R',Forest:'G',Wastes:'C'};
const orderedMana=keys=>[...sourceKeys].filter(c=>keys.includes(c)).join('');
const fixedSymbols=cost=>[...cost.matchAll(/\{([WUBRGC])\}/g)].map(m=>m[1]);
const alternateSymbols=cost=>[...cost.matchAll(/\{([^{}]*\/[^{}]+)\}/g)].map(m=>m[1]);
function landFace(f){return /\bLand\b/.test((f.type_line||'').split(' — ')[0])}
function landAbilities(face,produced){
 const direct=new Set(),conditional=new Set();
 const text=face.oracle_text||'',subtypes=(face.type_line||'').split(' — ')[1]||'';
 for(const [type,symbol] of Object.entries(basics)){
  if(subtypes.split(' ').includes(type)||face.name===type)direct.add(symbol)
 }
 let fromCommander=false;
 const candidates=orderedMana(produced||[]),lines=text.split('\n');
 for(const line of lines){
  const start=line.match(/^\(?\{T\}: Add ([^.]+)\.(.*)$/i);
  if(!start)continue;
  const [,output,rest]=start;
  if(/(?:spend .*only|spend .*to cast|only to|activate only|only if|can.t be spent|unless |if you |as long as|where X |for each |chosen |opponent|could produce|equal to|among |of those|that color|that type)/i.test(output+' '+rest))continue;
  if(/commander.s color identity/i.test(output)){fromCommander=true;continue}
  if(/any (?:one )?color|any combination of colors/i.test(output)){
   for(const k of 'WUBRG')direct.add(k);
  }else if(/^(?:\{[WUBRGC]\}|[, ]|or|and)+$/i.test(output)){
   for(const k of fixedSymbols(output))direct.add(k)
  }
 }
 // Treat the rest of Scryfall's listed production as potential, not guaranteed.
 if(!fromCommander){for(const k of candidates)if(!direct.has(k))conditional.add(k)}
 if(fromCommander&&candidates.includes('C')&&!direct.has('C'))conditional.add('C');
 return {direct:orderedMana([...direct]),conditional:orderedMana([...conditional]),fromCommander}
}
function manaMetadata(data){
 const faces=data.card_faces?.length?data.card_faces:[data],front=faces[0];
 const eligible=faces.filter((f,i)=>landFace(f)&&(i===0||data.layout==='modal_dfc'));
 // A spell face can also produce mana. Do not assign that output to its land back.
 const spellMakesMana=faces.some(f=>!landFace(f)&&/\badd\b/i.test(f.oracle_text||''));
 const lands=eligible.map(f=>landAbilities(f,f.produced_mana??(spellMakesMana?[]:data.produced_mana)));
 // Split spells have two printed costs. Adventures and spell/land cards use the front spell.
 const cost=data.layout==='split'?faces.map(f=>f.mana_cost||'').join(' // '):front.mana_cost??data.mana_cost??'';
 return {cost,identity:Array.isArray(data.color_identity)?orderedMana(data.color_identity):null,
  direct:orderedMana(lands.map(l=>l.direct).join('')),conditional:orderedMana(lands.map(l=>l.conditional).join('')),
  fromCommander:lands.some(l=>l.fromCommander)}
}
function basicMetadata(name){
 const basic=name.replace(/^Snow-Covered /i,'');
 const symbol=Object.entries(basics).find(([k])=>k.toLowerCase()===basic.toLowerCase())?.[1];
 return symbol?{value:0,frontLand:true,backLand:false,cost:'',direct:symbol,conditional:'',fromCommander:false,identity:symbol==='C'?'':symbol}:null
}
function colorReport(r,cmd,flags){
 const included=flags.includeCmd?cmd:[];
 const unknown=[...r.library,...included].filter(c=>typeof c.cost!=='string'||c.frontLand==null);
 const identity=orderedMana(cmd.map(c=>c.identity||'').join(''));
 const identityMissing=!cmd.length||cmd.some(c=>c.identity==null);
 const lands=r.lands.map(c=>{
  const base=orderedMana((c.direct||'')+(c.fromCommander&&!identityMissing?identity:''));
  const extra=[...(c.conditional||'')].filter(k=>!base.includes(k)).join('');
  return {...c,base,extra,source:orderedMana(base+(flags.conditional?extra:'')),unknown:typeof c.direct!=='string'||(c.fromCommander&&identityMissing)}
 });
 const spells=[...r.library.filter(c=>!c.land),...included].filter(c=>typeof c.cost==='string').map(c=>({...c,pips:fixedSymbols(c.cost),flex:alternateSymbols(c.cost)}));
 const rows=[...sourceKeys].map(k=>{
  const costs=spells.filter(c=>c.pips.includes(k)),sources=lands.filter(c=>c.source.includes(k));
  const pips=costs.reduce((n,c)=>n+c.pips.filter(p=>p===k).length,0);
  return {k,costs,pips,sources,conditional:lands.filter(c=>c.extra.includes(k))}
 });
 const unresolved=lands.filter(c=>c.unknown);
 const unknownLands=r.unknownType.length+unresolved.length;
 return {N:r.library.length,lands,rows,unknown,unknownLands,identityMissing,
  fixed:rows.reduce((v,c)=>v+c.pips,0),flex:spells.filter(c=>c.flex.length),
  conditional:lands.filter(c=>c.extra),excluded:lands.filter(c=>!c.source&&!c.unknown)}
}
function atLeastSources(N,num,seen,need){
 if(seen>N||seen<0)return null;
 if(need>num||need>seen)return 0;
 return inRange(landDistribution(N,num,seen),need)
}
// For distinct colors count hands containing both, then remove hands where
// the sole land in the union is one shared source. Each card pays one symbol.
function pairChance(N,sources,a,b,seen){
 if(seen>N||seen<0)return null;
 const A=sources.filter(s=>s.includes(a)).length;
 if(a===b)return atLeastSources(N,A,seen,2);
 const B=sources.filter(s=>s.includes(b)).length;
 const both=sources.filter(s=>s.includes(a)&&s.includes(b)).length,U=A+B-both;
 if(!A||!B||U<2||seen<2)return 0;
 const union=landDistribution(N,U,seen);
 const chance=1-landDistribution(N,A,seen)[0]-landDistribution(N,B,seen)[0]+union[0]-union[1]*both/U;
 return Math.min(1,Math.max(0,chance))
}
