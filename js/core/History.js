// Snapshot-модель undo/redo. Хранит deep-clone'ы состояний героя,
// index — текущая позиция. Лимит по умолчанию — 50 состояний (старые
// вытесняются с начала). Клонирование через JSON — данные героя чисто
// JSON-safe (без функций, Date, циклических ссылок), это гарантируется
// схемой hero.schema.json.

export class History {
  constructor(limit = 50) {
    this.limit = limit;
    this.states = [];
    this.index = -1;
  }

  reset(initialState) {
    this.states = [this._clone(initialState)];
    this.index = 0;
  }

  push(newState) {
    if (this.index < 0) { this.reset(newState); return; }
    const clone = this._clone(newState);
    const curStr = JSON.stringify(this.states[this.index]);
    const newStr = JSON.stringify(clone);
    if (curStr === newStr) return;
    this.states = this.states.slice(0, this.index + 1);
    this.states.push(clone);
    while (this.states.length > this.limit) this.states.shift();
    this.index = this.states.length - 1;
  }

  canUndo() {
    return this.index > 0;
  }

  canRedo() {
    return this.index >= 0 && this.index < this.states.length - 1;
  }

  undo() {
    if (!this.canUndo()) return null;
    this.index--;
    return this._clone(this.states[this.index]);
  }

  redo() {
    if (!this.canRedo()) return null;
    this.index++;
    return this._clone(this.states[this.index]);
  }

  _clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }
}
