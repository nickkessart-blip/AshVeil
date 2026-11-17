// Вкладка Stats: числовые характеристики героя.

const FIELDS = [
  { key: 'maxHp', label: 'Здоровье (maxHp)', min: 1 },
  { key: 'hpRegen', label: 'Реген HP/сек', min: 0 },
  { key: 'attackDamage', label: 'Урон атаки', min: 0 },
  { key: 'attackSpeed', label: 'Скорость атаки (1/сек)', min: 0.1, step: 0.05 },
  { key: 'attackRange', label: 'Дальность атаки', min: 0, step: 0.1 },
  { key: 'moveSpeed', label: 'Скорость движения', min: 0, step: 0.1 },
  { key: 'armor', label: 'Броня', min: 0 },
  { key: 'magicResist', label: 'Сопротивление магии', min: 0 },
  { key: 'manaMax', label: 'Мана (max)', min: 0 },
  { key: 'manaRegen', label: 'Реген маны/сек', min: 0, step: 0.1 }
];

export class StatsEditor {
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this._build();
  }

  _build() {
    let html = '<div class="section-title">Stats</div>';
    for (const f of FIELDS) {
      const step = f.step ?? 1;
      const min = f.min ?? 0;
      html +=
        '<div class="field"><label>' + f.label + '</label>' +
        '<input id="stat-' + f.key + '" type="number" min="' + min + '" step="' + step + '" />' +
        '</div>';
    }
    this.root.innerHTML = html;

    for (const f of FIELDS) {
      const el = document.getElementById('stat-' + f.key);
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        if (isFinite(v)) this.onChange(f.key, v);
      });
    }
  }

  render(hero) {
    const s = hero.stats || {};
    for (const f of FIELDS) {
      const el = document.getElementById('stat-' + f.key);
      el.value = (s[f.key] !== undefined && s[f.key] !== null) ? s[f.key] : '';
    }
  }
}
