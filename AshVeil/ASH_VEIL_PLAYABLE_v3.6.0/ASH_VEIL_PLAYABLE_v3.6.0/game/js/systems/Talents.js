// Применение выбранных талантов к герою.
// Аппликаторы хардкодятся по id таланта: эффекты разнородны
// (мутация params способностей, поля героя, talentMods).
//
// All legacy talent IDs are implemented. New Sentinel stat talents are data-driven.

const params=(h,id)=>Object.values(h.data.talents).flat().find(t=>t.id===id)?.params??{};

export const TALENT_APPLIERS = {
  // === Kael ===
  // Tier 3
  igni_longer: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.burnDur += 2; }
  },
  slash_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.lmb.params.arcDeg += 20; }
  },
  quen_strong: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.shieldAmount += 40; }
  },

  // Tier 6
  reflexes_fast: {
    implemented: true,
    apply: (h) => { h.evadeInterval = 6; }
  },
  aard_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.arcDeg += 20; }
  },
  igni_hot: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.damage *= 1.3; }
  },

  // Tier 9
  silver_master: {
    implemented: true,
    apply: (h) => { h.swordBonusMult = 1.3; }
  },
  quen_reflect: {
    implemented: true,
    apply: h=>{h.talentMods.reflectPct=params(h,'quen_reflect').reflectPct;}
  },
  passive_double: {
    implemented: true,
    apply: h=>{h.evadeMaxCharges=params(h,'passive_double').passiveCharges;h.evadeCharges=h.evadeMaxCharges;}
  },

  // Tier 12
  igni_trail: {
    implemented: true,
    apply: h=>{h.talentMods.groundBurn=params(h,'igni_trail').groundBurn;h.talentMods.groundDur=params(h,'igni_trail').groundDur;}
  },
  aard_stun_long: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.stunDur = 1; }
  },
  quen_heal: {
    implemented: true,
    apply: (h) => { h.talentMods.healOnCast = 60; }
  },

  // Tier 15
  aard_free: {
    implemented: true,
    apply: (h) => {
      const p = h.data.abilities.f.params;
      p.manaCost = 0;
      p.cooldown = Math.max(0, (p.cooldown || 0) - 20);
    }
  },
  witcher_master: {
    implemented: true,
    apply: h=>{h.talentMods.evadeSpells=params(h,'witcher_master').evadeSpells;}
  },
  sword_storm: {
    implemented: true,
    apply: (h) => { h.talentMods.doubleSlash = true; }
  },

  // Rin: every offered talent now has an actual effect.
  rain_wide:{implemented:true,apply:h=>{h.data.abilities.rmb.params.radius+=params(h,'rain_wide').radiusBonus;}},
  multishot_hot:{implemented:true,apply:h=>{h.data.abilities.q.params.damage+=params(h,'multishot_hot').damageBonus;}},
  roll_cd:{implemented:true,apply:h=>{h.data.abilities.e.params.cooldown+=params(h,'roll_cd').cdBonus;}},
  sniper_pierce:{implemented:true,apply:h=>{h.data.abilities.f.params.pierce=params(h,'sniper_pierce').pierce;}},
  lmb_speed:{implemented:true,apply:h=>{h.stats.attackSpeed*=params(h,'lmb_speed').attackSpeedMult;}},
  rain_burn:{implemented:true,apply:h=>{Object.assign(h.data.abilities.rmb.params,params(h,'rain_burn'));}},
  q_mana:{implemented:true,apply:h=>{for(const a of Object.values(h.data.abilities))if(a.params?.manaCost)a.params.manaCost*=params(h,'q_mana').manaCostMult;}},
  hp_shield:{implemented:true,apply:h=>{h.talentMods.autoShield=params(h,'hp_shield').autoShield;}},
  lmb_range:{implemented:true,apply:h=>{h.data.abilities.lmb.params.range+=params(h,'lmb_range').rangeBonus;h.stats.attackRange+=params(h,'lmb_range').rangeBonus;}},
  sniper_cd:{implemented:true,apply:h=>{h.data.abilities.f.params.cooldown+=params(h,'sniper_cd').cdBonus;}},
  roll_shield:{implemented:true,apply:h=>{h.talentMods.shieldOnDash=params(h,'roll_shield').shieldOnDash;}},
  rain_cd:{implemented:true,apply:h=>{h.data.abilities.rmb.params.cooldown+=params(h,'rain_cd').cdBonus;}},
  sniper_execute:{implemented:true,apply:h=>{h.data.abilities.f.params.execute=params(h,'sniper_execute').execute;}},
  multishot_double:{implemented:true,apply:h=>{h.talentMods.doubleCone=params(h,'multishot_double').doubleCast;}},
  wind_rider:{implemented:true,apply:h=>{h.stats.moveSpeed*=params(h,'wind_rider').moveSpeedMult;}},

  // === Kenta ===
  // Tier 3
  kenta_rmb_cd: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.cooldown -= 1.5; }
  },
  kenta_lmb_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.lmb.params.arcDeg += 15; }
  },
  kenta_passive_cd: {
    implemented: true,
    apply: (h) => { h.evadeInterval = 7; }
  },

  // Tier 6
  kenta_dash_far: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.range += 1.5; }
  },
  kenta_rmb_dmg: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.damage += 20; }
  },
  kenta_shadow_speed: {
    implemented: true,
    apply: (h) => { h.talentMods.shadowSpeedMult = 1.2; }
  },

  // Tier 9
  kenta_f_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.arcDeg += 20; }
  },
  kenta_stun_long: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.stunDur += 0.3; }
  },
  kenta_hp: {
    implemented: true,
    apply: (h) => { h.stats.maxHp += 80; h.maxHp += 80; h.hp += 80; }
  },

  // Tier 12
  kenta_blade_dmg: {
    implemented: true,
    apply: (h) => { h.talentMods.bladeDmgMult = 1.15; }
  },
  kenta_q_cd: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.cooldown -= 3; }
  },
  kenta_f_dmg: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.damage += 60; }
  },

  // Tier 15
  kenta_execute: {
    implemented: true,
    apply: (h) => { h.talentMods.executeKunai = true; }
  },
  kenta_shadow_full: {
    implemented: true,
    apply: (h) => { h.talentMods.shadowSpeedFull = true; }
  },
  kenta_f_free: {
    implemented: true,
    apply: (h) => {
      const p = h.data.abilities.f.params;
      p.manaCost = 0;
      p.cooldown = Math.max(0, p.cooldown - 20);
    }
  },

  // === Weaver ===
  // Tier 3
  weaver_rmb_radius: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.radius += 0.8; }
  },
  weaver_q_slow: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.slowPct += 0.1; }
  },
  weaver_hp: {
    implemented: true,
    apply: (h) => { h.stats.maxHp += 60; h.maxHp += 60; h.hp += 60; }
  },

  // Tier 6
  weaver_rmb_burn: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.burnDps = (h.data.abilities.rmb.params.burnDps || 0) + 8; }
  },
  weaver_q_dmg: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.damage += 20; }
  },
  weaver_ms: {
    implemented: true,
    apply: (h) => { h.stats.moveSpeed += 0.5; h.speed += 0.5; }
  },

  // Tier 9
  weaver_f_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.arcDeg += 20; }
  },
  weaver_lmb_dmg: {
    implemented: true,
    apply: (h) => { h.data.abilities.lmb.params.damage += 15; }
  },
  weaver_mana: {
    implemented: true,
    apply: (h) => { h.stats.manaMax += 60; h.maxMana += 60; h.mana += 60; }
  },

  // Tier 12
  weaver_f_cd: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.cooldown -= 15; }
  },
  weaver_rmb_cd: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.cooldown -= 2; }
  },
  weaver_armor: {
    implemented: true,
    apply: (h) => { h.stats.armor += 5; }
  },

  // Tier 15
  weaver_f_root: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.stunDur = 0.6; }
  },
  weaver_q_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.arcDeg += 30; }
  },
  weaver_poison_master: {
    implemented: true,
    apply: (h) => { h.talentMods.poisonMaster = true; }
  },

  // === Atlas ===
  // Tier 3
  atlas_q_up: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.shieldAmount += 60; }
  },
  atlas_rmb_wide: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.arcDeg += 15; }
  },
  atlas_hp: {
    implemented: true,
    apply: (h) => { h.stats.maxHp += 100; h.maxHp += 100; h.hp += 100; }
  },

  // Tier 6
  atlas_armor: {
    implemented: true,
    apply: (h) => { h.stats.armor += 5; }
  },
  atlas_rmb_stun: {
    implemented: true,
    apply: (h) => { h.data.abilities.rmb.params.stunDur += 0.3; }
  },
  atlas_f_dmg: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.damage += 50; }
  },

  // Tier 9
  atlas_stance_buff: {
    implemented: true,
    apply: (h) => { h.talentMods.stanceMult = 2.0; }
  },
  atlas_q_cd: {
    implemented: true,
    apply: (h) => { h.data.abilities.q.params.cooldown -= 3; }
  },
  atlas_reg: {
    implemented: true,
    apply: (h) => { h.stats.hpRegen += 2; }
  },

  // Tier 12
  atlas_f_knock: {
    implemented: true,
    apply: (h) => { h.data.abilities.f.params.knockback += 40; }
  },
  atlas_ms: {
    implemented: true,
    apply: (h) => { h.stats.moveSpeed += 0.4; h.speed += 0.4; }
  },
  atlas_lmb_dmg: {
    implemented: true,
    apply: (h) => { h.data.abilities.lmb.params.flatDamage = (h.data.abilities.lmb.params.flatDamage || 0) + 10; }
  },

  // Tier 15
  atlas_f_free: {
    implemented: true,
    apply: (h) => {
      const p = h.data.abilities.f.params;
      p.manaCost = 0;
      p.cooldown = Math.max(0, p.cooldown - 20);
    }
  },
  atlas_q_heal: {
    implemented: true,
    apply: (h) => { h.talentMods.healOnCast = (h.talentMods.healOnCast || 0) + 100; }
  },
  atlas_unkillable: {
    implemented: true,
    apply: (h) => { h.stats.hpRegen += 3; }
  }
};

export function getTalentApplier(id) {
  return TALENT_APPLIERS[id] || null;
}

export function isTalentImplemented(id) {
  const e = TALENT_APPLIERS[id];
  return !!(e && e.implemented);
}
