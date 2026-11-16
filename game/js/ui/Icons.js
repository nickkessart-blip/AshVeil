export function abilityIcon(ability){
 const symbols={arc:'melee',cone:'cone',projectile:'rifle',shield:'shield',toggle:'toggle',aoe_circle:'grenade',dash:'dash',heal_beam:'heal',heal_area:'heal',steroid:'boost',passive_timer:'passive'};
 const symbol=symbols[ability?.template]||'passive';
 return `<svg class="ability-icon" viewBox="0 0 48 48" aria-hidden="true"><use href="/assets/ui/abilities.svg#${symbol}"/></svg>`;
}
