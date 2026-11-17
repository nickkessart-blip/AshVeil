const STORAGE_KEY = 'ashveil_save_v1';

export class Settings {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { settings: {} };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { settings: {} };
      if (!parsed.settings || typeof parsed.settings !== 'object') parsed.settings = {};
      return parsed;
    } catch (e) {
      return { settings: {} };
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      // приватный режим / переполнение — молча игнорируем
    }
  }

  get(key, def) {
    const v = this.data.settings[key];
    return v === undefined ? def : v;
  }

  set(key, val) {
    this.data.settings[key] = val;
    this._save();
  }
}
