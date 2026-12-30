'use strict';
const newID=()=>crypto.randomUUID();
const binder='binder';
const normalize=n=>n.toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ').trim();
const has=(c,id)=>c.uses.includes(id);
const newCopy=(n,loc=binder,uses=[],s='',num='',f='Regular')=>({id:newID(),n,loc,uses,s,num,f});
function sample(){
 const decks=[
 ['Dragonfire','The Ur-Dragon','WUBRG'],
 ['Dead Man’s Tide','Admiral Beckett Brass','UBR'],
 ['Elven Empire','Lathril, Blade of the Elves','BG'],
 ['Midnight Veil','Yuriko, the Tiger’s Shadow','UB']
 ].map(([n,cmd,colors],art)=>({id:'d'+art,n,cmd,colors,art}));
 const cards=[
 ['Sol Ring',1,[0,1,3],'CMM','410'],
 ['Arcane Signet',2,[0,2],'CMM','367'],
 ['Rhystic Study',1,[0,1],'PCY','45'],
 ['Lightning Greaves',2,[2,3],'CMM','398'],
 ['Cyclonic Rift',1,[1,3],'RTR','35'],
 ['Command Tower',0,[0,3],'CMM','659']
 ].map(([n,i,uses,s,num])=>newCopy(n,'d'+i,uses.map(x=>'d'+x),s,num));
 const lists=[
 "Atarka, World Render|Dragonlord Atarka|Dragonlord Dromoka|Dragonlord Ojutai|Dragonlord Silumgar|Dragonlord Kolaghan|Hellkite Charger|Balefire Dragon|Terror of the Peaks|Scourge of Valkas|Lathliss, Dragon Queen|Utvara Hellkite|Dragon Tempest|Dragon's Hoard|Herald's Horn|Sarkhan's Triumph|Temur Ascendancy|Garruk's Uprising|Cultivate|Kodama's Reach|Farseek|Nature's Lore|Three Visits|Rampant Growth|Chromatic Lantern|Fellwar Stone|Skyshroud Claim|Dragonlord's Servant|Dragonspeaker Shaman|Sarkhan, Fireblood|Tiamat|Miirym, Sentinel Wyrm|Ancient Copper Dragon|Ancient Silver Dragon|Ancient Brass Dragon|Ancient Gold Dragon|Ancient Bronze Dragon|Goldspan Dragon|Klauth, Unrivaled Ancient|Ganax, Astral Hunter|Savage Ventmaw|Old Gnawbone|Silumgar, the Drifting Death|Dromoka, the Eternal|Ojutai, Soul of Winter|Kolaghan, the Storm's Fury|Crux of Fate|Swords to Plowshares|Beast Within|Chaos Warp|Kindred Discovery|Kindred Summons|Heroic Intervention|Wrathful Red Dragon|Thunderbreak Regent|Dragon Broodmother|Scion of the Ur-Dragon|Vandalblast|Path of Ancestry|Exotic Orchard|The World Tree|Terramorphic Expanse|Evolving Wilds|Frontier Bivouac|Mystic Monastery|Seaside Citadel|Savage Lands|Arcane Sanctum|Jungle Shrine|Crumbling Necropolis|Opulent Palace|Sandsteppe Citadel|Nomad Outpost|Haven of the Spirit Dragon|Crucible of the Spirit Dragon|Unclaimed Territory",
 "Malcolm, Keen-Eyed Navigator|Breeches, Brazen Plunderer|Captain Lannery Storm|Captain Vargus Wrath|Corsair Captain|Coercive Recruiter|Daring Saboteur|Dire Fleet Captain|Dire Fleet Daredevil|Dire Fleet Poisoner|Dire Fleet Neckbreaker|Dire Fleet Ravager|Fathom Fleet Captain|Fathom Fleet Boarder|Hostage Taker|Kitesail Freebooter|Kitesail Larcenist|Merchant Raiders|Port Razer|Protean Raider|Ragavan, Nimble Pilferer|Ramirez DePietro, Pillager|Revel in Riches|Ruin Raider|Siren Stormtamer|Spectral Sailor|Storm Fleet Aerialist|Storm Fleet Sprinter|Storm Fleet Negotiator|Warkite Marauder|Zara, Renegade Recruiter|Admiral Brass, Unsinkable|Captain Storm, Cosmium Raider|Breeches, Eager Pillager|Malcolm, Alluring Scoundrel|Forerunner of the Coalition|Angrath's Marauders|Chart a Course|Pirate's Pillage|Pirate's Cutlass|Kindred Discovery|Coastal Piracy|Reconnaissance Mission|Bident of Thassa|Shared Animosity|Counterspell|Negate|Terminate|Feed the Swarm|Chaos Warp|Blasphemous Act|Rakdos Signet|Dimir Signet|Izzet Signet|Wayfarer's Bauble|Fellwar Stone|Talisman of Dominance|Talisman of Creativity|Talisman of Indulgence|Exotic Orchard|Crumbling Necropolis|Path of Ancestry|Evolving Wilds|Terramorphic Expanse|Unclaimed Territory|Secluded Courtyard|Rogue's Passage|Access Tunnel|Drowned Catacomb|Dragonskull Summit|Sulfur Falls",
 "Llanowar Elves|Fyndhorn Elves|Elvish Mystic|Elves of Deep Shadow|Elvish Archdruid|Elvish Warmaster|Elvish Clancaller|Elvish Champion|Elvish Visionary|Elvish Harbinger|Elvish Promenade|Elvish Guidance|Elvish Vanguard|Elvish Rejuvenator|Imperious Perfect|Ezuri, Renegade Leader|Priest of Titania|Marwyn, the Nurturer|Beast Whisperer|Heritage Druid|Nettle Sentinel|Dwynen, Gilt-Leaf Daen|Dwynen's Elite|Shaman of the Pack|Skemfar Shadowsage|Skemfar Avenger|Harald, King of Skemfar|Harald Unites the Elves|Lys Alana Huntmaster|Lys Alana Scarblade|Poison-Tip Archer|Reclamation Sage|Farhaven Elf|Wood Elves|Wirewood Symbiote|Wirewood Channeler|Wirewood Herald|Timberwatch Elf|Wellwisher|Realmwalker|Pact of the Serpent|Return of the Wildspeaker|Shamanic Revelation|Lead the Stampede|Harvest Season|Cultivate|Kodama's Reach|Rampant Growth|Heroic Intervention|Beast Within|Putrefy|Assassin's Trophy|Golgari Signet|Talisman of Resilience|Skullclamp|Staff of Domination|Throne of the God-Pharaoh|Overwhelming Stampede|Craterhoof Behemoth|End-Raze Forerunners|Miara, Thorn of the Glade|Wirewood Lodge|Gilt-Leaf Palace|Skemfar Elderhall|Llanowar Wastes|Woodland Cemetery|Golgari Rot Farm|Path of Ancestry|Bojuka Bog",
 "Changeling Outcast|Slither Blade|Triton Shorestalker|Mist-Cloaked Herald|Faerie Seer|Spectral Sailor|Ornithopter|Gingerbrute|Tetsuko Umezawa, Fugitive|Invisible Stalker|Siren Stormtamer|Gudul Lurker|Tormented Soul|Network Disruptor|Moon-Circuit Hacker|Ninja of the Deep Hours|Ingenious Infiltrator|Mist-Syndicate Naga|Thousand-Faced Shadow|Prosperous Thief|Silver-Fur Master|Sakashima's Student|Fallen Shinobi|Higure, the Still Wind|Ink-Eyes, Servant of Oni|Mistblade Shinobi|Mukotai Ambusher|Nezumi Prowler|Skullsnatcher|Throat Slitter|Dokuchi Silencer|Biting-Palm Ninja|Walker of Secret Ways|Nashi, Moon Sage's Scion|Satoru Umezawa|Vela the Night-Clad|Arcane Adaptation|Cover of Darkness|Reconnaissance Mission|Brainstorm|Ponder|Preordain|Consider|Opt|Serum Visions|Mystical Tutor|Lim-Dûl's Vault|Dig Through Time|Treasure Cruise|Temporal Trespass|Temporal Mastery|Commit // Memory|Counterspell|Negate|Reality Shift|Go for the Throat|Feed the Swarm|Dimir Signet|Talisman of Dominance|Drowned Catacomb|Sunken Hollow|Choked Estuary|Underground River|Dismal Backwater|Path of Ancestry|Rogue's Passage|Access Tunnel"
 ];
 const lands=['Forest Mountain Island Plains Swamp','Island Swamp Mountain','Forest Forest Swamp','Island Swamp'];
 decks.forEach((d,i)=>{
  const names=[d.cmd,...lists[i].split('|')],basics=lands[i].split(' ');
  let left=100-cards.filter(c=>has(c,d.id)).length-names.length;
  while(left>0)names.push(basics[--left%basics.length]);
  names.forEach(n=>cards.push(newCopy(n,d.id,[d.id])));
 });
 return {decks,cards,history:[]};
}
function status(db,id){
 const list=db.cards.filter(c=>has(c,id)),need=list.filter(c=>c.loc!==id);
 return {list,need,count:list.length-need.length,full:list.length===100&&!need.length};
}
function plan(db,selected){
 const conflicts=[],moves=[];
 for(const c of db.cards){
  const targets=selected.filter(id=>has(c,id));
  if(targets.length>1)conflicts.push(c);
  else if(targets.length&&targets[0]!==c.loc)moves.push({id:c.id,from:c.loc,to:targets[0]});
 }
 return {conflicts,moves};
}
function move(db,moves,log=true){
 for(const m of moves){
  const c=db.cards.find(c=>c.id===m.id);
  if(!c||c.loc!==m.from||!(m.to===binder||has(c,m.to)))throw Error('Card locations have changed. Review your list again.');
 }
 for(const m of moves) db.cards.find(c=>c.id===m.id).loc=m.to;
 if(log&&moves.length)db.history.unshift({moves,time:Date.now()});
 db.history=db.history.slice(0,40);
}
