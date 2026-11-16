import {readFile,readdir,writeFile}from'node:fs/promises';
const base=new URL('../',import.meta.url),read=async p=>JSON.parse(await readFile(new URL(p,base),'utf8'));
const heroes={};for(const file of (await readdir(new URL('data/heroes/',base))).filter(f=>f.endsWith('.json')).sort()){const h=await read('data/heroes/'+file);heroes[h.id]=h;}
for(const [name,data,symbol]of [['heroes',heroes,'HEROES_DATA'],['balance',await read('data/balance.json'),'BALANCE_DATA'],['perks',await read('data/perks.json'),'PERKS_DATA'],['equipment',await read('data/equipment.json'),'EQUIPMENT_DATA']]){await writeFile(new URL('game/js/generated/'+name+'-data.js',base),'// Generated from data/. Runtime has no build dependency.\nexport const '+symbol+' = '+JSON.stringify(data)+';\nexport default '+symbol+';\n');}
console.log('Synced heroes, balance, perks and equipment.');
