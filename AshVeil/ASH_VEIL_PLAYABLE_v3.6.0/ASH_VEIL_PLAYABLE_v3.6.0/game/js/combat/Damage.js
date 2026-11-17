// Расчёт и нанесение урона.
// Формула MOBA-типа: armor/(100+armor) как % снижения.
// Учитывает пассив-уклонение (evade) и модификатор меча.
// Добавлен High-Ground Miss (25% при разнице высот > 0.8).
// Добавлено поглощение урона щитом (Квен).
// Добавлен lastAttacker (для трекинга убийств).

import {combatRandom} from '../core/CombatRandom.js';
import { GAMEPLAY, STRUCTURES } from '../config.js';

let damageOrder=0;

export function tryEvade(target) {
  if (!target) return false;
  if(target.evadeReady){
    if(target.evadeCharges!==undefined){if(target.evadeCharges<=0)return false;target.evadeCharges--;if(target.evadeCooldown<=0)target.evadeCooldown=target.evadeInterval||8;return true;}
    if(target.evadeCooldown<=0){target.evadeCooldown=target.evadeInterval||8;return true;}
  }
  return false;
}

export function applyDamage(target, rawAmount, source, opts = {}) {
  if (!target || target.hp <= 0 || target.isDead || !Number.isFinite(rawAmount) || rawAmount<=0 || target===source || target.isProtected?.() || (source?.faction && source.faction===target.faction)) return 0;
  
  if (!opts.dot && (!opts.spell || target.talentMods?.evadeSpells) && tryEvade(target)) return 0;

  if (source) target.lastCombatAt=target.combatTime??0;
  if(source){source.lastCombatAt=source.combatTime??0;if(target.isHero){source._attackedHeroFaction=target.faction;source._aggroRemaining=STRUCTURES.aggroMemory;}}
  target.lastAttacker = source;

  // High-ground miss
  if (source && source.position && target.position && !opts.dot) {
    const heightDiff = target.position.y - source.position.y;
    if (heightDiff > GAMEPLAY.highGroundThreshold) {
      if (combatRandom() < GAMEPLAY.highGroundMissChance) {
        return 0; // Miss
      }
    }
  }

  let mult = 1;
  if (source && source.swordMode && target.creatureType) {
    const bonusVs = source.swordMode === 'silver' ? ['machine','minion','monster'] : ['humanoid'];
    if (bonusVs.includes(target.creatureType)) {
      mult = source.swordBonusMult ?? 1.2;
    }
  }
  if(source?.isHero&&target.creatureType==='structure'&&target.hasHostileWave&&!target.hasHostileWave())mult*=STRUCTURES.heroDamageWithoutWave;
  const scaled = rawAmount * mult;
  const armor = target.getArmor?.() ?? target.stats?.armor ?? 0;
  let finalDamage = Math.max(opts.dot ? 0 : 1, scaled * (1 - armor / (100 + armor)));

  // Поглощение щитом
  if (target.shield && target.shield.amount > 0) {
    const absorb = Math.min(target.shield.amount, finalDamage);
    target.shield.amount -= absorb;
    const owner=target.shield.source||target;if(owner.metrics)owner.metrics.shielding+=absorb;
    if(!opts.reflected&&source&&target.talentMods?.reflectPct)applyDamage(source,absorb*target.talentMods.reflectPct,target,{reflected:true,spell:true});
    finalDamage -= absorb;
    if (finalDamage <= 0) {
      target.lastDamageTime = Date.now();
      return 0; // Полностью поглощено
    }
  }

  finalDamage=Math.min(target.hp,finalDamage);
  if(source?.metrics){if(target.isHero)source.metrics.heroDamage+=finalDamage;else if(target.creatureType==='structure')source.metrics.structureDamage+=finalDamage;else if(target.faction==='neutral')source.metrics.neutralDamage+=finalDamage;
   if(source.basePos&&target.position.distanceTo(source.basePos)<STRUCTURES.baseDangerRange)source.metrics.defenseDamage+=finalDamage;}
  target.hp = Math.max(0, target.hp - finalDamage);
  target.lastDamageOrder=++damageOrder;
  target.lastDamageTime = Date.now();
  return finalDamage;
}
