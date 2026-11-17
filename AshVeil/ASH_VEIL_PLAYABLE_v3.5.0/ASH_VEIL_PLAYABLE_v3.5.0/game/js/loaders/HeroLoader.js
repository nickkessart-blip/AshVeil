import HEROES_DATA from '../generated/heroes-data.js';

export class HeroLoader {
  static async load(id) {
    if (!id || typeof id !== 'string') {
      throw new Error('HeroLoader.load: id is required');
    }
    const data = HEROES_DATA[id];
    if (!data) throw new Error("HeroLoader: hero '" + id + "' not found");
    HeroLoader._validate(data);
    return (typeof structuredClone === 'function') ? structuredClone(data) : JSON.parse(JSON.stringify(data));
  }

  static async loadAll() {
    const result = [];
    for (const [id, original] of Object.entries(HEROES_DATA)) {
      try {
        const data = (typeof structuredClone === 'function') ? structuredClone(original) : JSON.parse(JSON.stringify(original));
        HeroLoader._validate(data);
        result.push(data);
      } catch (e) {
        console.warn('Skipping invalid hero:', id, e);
      }
    }
    const order = { fighter: 1, ranger: 2, assassin: 3, woodsman: 4, tank: 5 };
    const first={striker:0,bulwark:1,flatline:2};
    result.sort((a,b)=>(first[a.id]??(order[a.role]??9)+10)-(first[b.id]??(order[b.role]??9)+10));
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
