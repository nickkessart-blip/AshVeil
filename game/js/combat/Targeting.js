// All direct and projectile attacks share the same cover and objective rules.
export const isAttackable = (source,target) => !!target && target!==source && target.hp>0 && !target.isDead && target.faction!==source.faction && !target.isProtected?.();
export const hasLineOfFire = (world,source,target) => !world || world.lineClear(source.position.x,source.position.z,target.position.x,target.position.z,.05);
