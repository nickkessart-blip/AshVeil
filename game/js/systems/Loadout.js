import equipment from '../generated/equipment-data.js';
const STORAGE_KEY='ashveil_tier_loadouts_v1';
const allowedStats=new Set(['maxHp','armor','attackDamage','attackSpeed','moveSpeed','manaMax','manaRegen','hpRegen']);
export class Loadout {
 static get catalog(){return equipment;}
 static getPerks(){return equipment.items;}
 static getItem(id){return equipment.items.find(item=>item.id===id)??null;}
 static tierItems(tier){return equipment.items.filter(item=>item.tier===tier);}
 static defaultPlan(preset=0){const rule=equipment.presets[preset]??equipment.presets[0];return Object.fromEntries(equipment.tiers.map(t=>[t.id,rule.categories.map(c=>this.tierItems(t.id).find(i=>i.category===c).id)]));}
 static normalize(plan,preset=0){const fallback=this.defaultPlan(preset);const result={};for(const t of equipment.tiers){const valid=new Set(this.tierItems(t.id).map(i=>i.id));const ids=Array.isArray(plan?.[t.id])?[...new Set(plan[t.id])].filter(id=>valid.has(id)):[];result[t.id]=[...new Set([...ids,...fallback[t.id]])].slice(0,equipment.choicesPerTier);}return result;}
 static validPlan(plan){return equipment.tiers.every(t=>Array.isArray(plan?.[t.id])&&plan[t.id].length===equipment.choicesPerTier&&new Set(plan[t.id]).size===equipment.choicesPerTier&&plan[t.id].every(id=>this.getItem(id)?.tier===t.id));}
 static loadPresets(){let raw;try{raw=JSON.parse(localStorage.getItem(STORAGE_KEY));}catch{}return {active:Number.isInteger(raw?.active)&&raw.active>=0&&raw.active<3?raw.active:0,presets:equipment.presets.map((p,i)=>({name:String(raw?.presets?.[i]?.name??p.name).slice(0,24),plan:this.normalize(raw?.presets?.[i]?.plan,i)}))};}
 static savePresets(value){const safe={active:Math.max(0,Math.min(2,Number(value.active)||0)),presets:equipment.presets.map((p,i)=>({name:String(value.presets?.[i]?.name??p.name).slice(0,24),plan:this.normalize(value.presets?.[i]?.plan,i)}))};try{localStorage.setItem(STORAGE_KEY,JSON.stringify(safe));}catch{}return safe;}
 static loadSelected(){const s=this.loadPresets();return s.presets[s.active].plan;}
 static save(plan){const s=this.loadPresets();s.presets[s.active].plan=this.normalize(plan);this.savePresets(s);}
 static prepare(hero,plan){if(!hero||hero._equipmentPrepared)return;hero._equipmentPlan=this.normalize(plan);hero._equipment={};hero._equipmentPrepared=true;}
 static activeCountForLevel(level){return equipment.tiers.filter(t=>t.level<=level).length;}
 static nextOffer(hero,level=hero.level){if(!hero?._equipmentPrepared)return null;return equipment.tiers.find(t=>t.level<=level&&!hero._equipment[t.id])??null;}
 static options(hero,tier){return (hero._equipmentPlan?.[tier]??[]).map(id=>this.getItem(id)).filter(Boolean);}
 static equip(hero,tier,id){const def=equipment.tiers.find(t=>t.id===tier),item=this.getItem(id);if(!def||hero.level<def.level||!hero._equipmentPrepared||hero._equipment[tier]||!hero._equipmentPlan[tier]?.includes(id)||item?.tier!==tier||hero.isDead)return false;const oldHp=hero.maxHp,oldMana=hero.maxMana;
  for(const [key,value]of Object.entries(item.effects.stats)){if(!allowedStats.has(key)||!Number.isFinite(value)||value<0)throw new Error('Некорректный модуль '+id);hero.stats[key]=(hero.stats[key]??0)+value;}
  hero.maxHp=hero.stats.maxHp;hero.maxMana=hero.stats.manaMax;hero.hp=Math.min(hero.maxHp,hero.hp+Math.max(0,hero.maxHp-oldHp));hero.mana=Math.min(hero.maxMana,hero.mana+Math.max(0,hero.maxMana-oldMana));hero.speed=hero.stats.moveSpeed;hero._equipment[tier]=id;return true;
 }
 static activateForLevel(hero,level){if(!hero?._equipmentPrepared||hero.isDead)return 0;if(hero.isBot){let offer;while((offer=this.nextOffer(hero,level))){const options=this.options(hero,offer.id);const preferred=hero.role==='tank'?'armor':hero.role==='ranger'||hero.role==='assassin'?'damage':'mana';const item=options.find(i=>i.category===preferred)??options[0];if(!item||!this.equip(hero,offer.id,item.id))break;}}return Object.keys(hero._equipment).length;}
 static snapshot(hero){return equipment.tiers.map(t=>({tier:t.id,level:t.level,id:hero._equipment?.[t.id]??null,available:hero.level>=t.level,options:hero._equipmentPlan?.[t.id]??[]}));}
 static icon(category){return `<svg class="module-icon" viewBox="0 0 40 40" aria-hidden="true"><use href="/assets/ui/equipment.svg#${['armor','mobility','damage','attackSpeed','mana','health'].includes(category)?category:'armor'}"/></svg>`;}
}
