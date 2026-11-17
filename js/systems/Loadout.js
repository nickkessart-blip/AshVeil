import perksData from '../../../data/perks.json';
import { LOADOUT } from '../config.js';

export class Loadout {
  static getPerks() {
    return Array.isArray(perksData.perks) ? perksData.perks : [];
  }

  static loadSelected() {
    try {
      const raw = localStorage.getItem(LOADOUT.storageKey);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return [];
      if (!Array.isArray(data.loadout)) return [];
      const valid = new Set(this.getPerks().map(p => p.id));
      return data.loadout.filter(id => valid.has(id)).slice(0, LOADOUT.slots);
    } catch (e) {
      return [];
    }
  }

  static save(ids) {
    try {
      const raw = localStorage.getItem(LOADOUT.storageKey);
      let data = {};
      if (raw) {
        try { data = JSON.parse(raw) || {}; } catch (e) { data = {}; }
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) data = {};
      data.loadout = Array.isArray(ids) ? ids.slice(0, LOADOUT.slots) : [];
      localStorage.setItem(LOADOUT.storageKey, JSON.stringify(data));
    } catch (e) {}
  }

  static applyTo(hero, selectedIds) {
    if (!hero || !Array.isArray(selectedIds) || selectedIds.length === 0) return;
    const map = new Map(this.getPerks().map(p => [p.id, p]));
    const oldMaxHp = hero.maxHp;
    const oldMaxMana = hero.maxMana;

    for (const id of selectedIds) {
      const p = map.get(id);
      if (!p) continue;
      const eff = p.effects || {};

      if (eff.stats && typeof eff.stats === 'object') {
        for (const k of Object.keys(eff.stats)) {
          const v = eff.stats[k];
          if (typeof v !== 'number') continue;
          hero.stats[k] = (hero.stats[k] || 0) + v;
        }
      }
      if (typeof eff.xpMultiplier === 'number' && eff.xpMultiplier > 0) {
        hero.perkXpMult = (hero.perkXpMult || 1) * eff.xpMultiplier;
      }
    }

    if (typeof hero.stats.maxHp === 'number') {
      hero.maxHp = hero.stats.maxHp;
      hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(0, hero.maxHp - oldMaxHp));
    }
    if (typeof hero.stats.manaMax === 'number') {
      hero.maxMana = hero.stats.manaMax;
      hero.mana = Math.min(hero.maxMana, hero.mana + Math.max(0, hero.maxMana - oldMaxMana));
    }
    if (typeof hero.stats.moveSpeed === 'number') {
      hero.speed = hero.stats.moveSpeed;
    }
  }
}
