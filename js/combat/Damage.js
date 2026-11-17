// Расчёт и нанесение урона.
// Формула MOBA-типа: armor/(100+armor) как % снижения.
// Учитывает пассив-уклонение (evade) и модификатор меча.
// Добавлен High-Ground Miss (25% при разнице высот > 0.8).
// Добавлено поглощение урона щитом (Квен).
// Добавлен lastAttacker (для трекинга убийств).

import { GAMEPLAY } from '../config.js';

export function tryEvade(target) {
  if (!target) return false;
  if (target.evadeReady && target.evadeCooldown <= 0) {
    target.evadeCooldown = target.evadeInterval || 8;
    return true;
  }
  return false;
}

export function applyDamage(target, rawAmount, source, opts = {}) {
  if (!target || target.hp <= 0) return 0;
  
  if (!opts.dot && tryEvade(target)) return 0;

  if (source) target.lastAttacker = source;

  // High-ground miss
  if (source && source.position && target.position && !opts.dot) {
    const heightDiff = target.position.y - source.position.y;
    if (heightDiff > GAMEPLAY.highGroundThreshold) {
      if (Math.random() < GAMEPLAY.highGroundMissChance) {
        return 0; // Miss
      }
    }
  }

  let mult = 1;
  if (source && source.swordMode && target.creatureType) {
    const bonusVs = source.swordMode === 'silver' ? 'monster' : 'humanoid';
    if (target.creatureType === bonusVs) {
      mult = source.swordBonusMult ?? 1.2;
    }
  }
  const scaled = rawAmount * mult;
  const armor = (target.stats && target.stats.armor) || 0;
  let finalDamage = Math.max(1, scaled * (1 - armor / (100 + armor)));

  // Поглощение щитом
  if (target.shield && target.shield.amount > 0) {
    const absorb = Math.min(target.shield.amount, finalDamage);
    target.shield.amount -= absorb;
    finalDamage -= absorb;
    if (finalDamage <= 0) {
      target.lastDamageTime = Date.now();
      return 0; // Полностью поглощено
    }
  }

  target.hp = Math.max(0, target.hp - finalDamage);
  target.lastDamageTime = Date.now();
  return finalDamage;
}
