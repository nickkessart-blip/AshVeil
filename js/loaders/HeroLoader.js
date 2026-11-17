const heroModules = import.meta.glob('../../../data/heroes/*.json', { eager: true });

export class HeroLoader {
  static async load(id) {
    if (!id || typeof id !== 'string') {
      throw new Error('HeroLoader.load: id is required');
    }
    const suffix = '/' + id + '.json';
    const key = Object.keys(heroModules).find(k => k.endsWith(suffix));
    if (!key) {
      throw new Error("HeroLoader: hero '" + id + "' not found");
    }
    const mod = heroModules[key];
    const data = (mod && mod.default) ? mod.default : mod;
    HeroLoader._validate(data);
    return data;
  }

  static async loadAll() {
    const result = [];
    for (const key of Object.keys(heroModules)) {
      const mod = heroModules[key];
      const data = (mod && mod.default) ? mod.default : mod;
      try {
        HeroLoader._validate(data);
        result.push(data);
      } catch (e) {
        console.warn('Skipping invalid hero:', key, e);
      }
    }
    // Сортируем: fighter, ranger, assassin, woodsman, tank
    const order = { fighter: 1, ranger: 2, assassin: 3, woodsman: 4, tank: 5 };
    result.sort((a, b) => (order[a.role] || 99) - (order[b.role] || 99));
    return result;
  }

  static _validate(data) {
    if (!data || typeof data !== 'object') throw new Error('Hero data is not an object');
    const required = ['id', 'name', 'role', 'stats', 'abilities', 'talents', 'skins'];
    for (const k of required) {
      if (data[k] === undefined || data[k] === null) throw new Error("Missing field '" + k + "'");
    }
  }
}
