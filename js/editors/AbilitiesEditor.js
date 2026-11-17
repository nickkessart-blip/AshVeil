// Вкладка Abilities: редактор 5 шаблонов способностей.
// Шаблоны: arc, cone, projectile, shield, toggle.
// Пассив (passive_timer) — readonly, редактирование в Phase 3c.
//
// Модель: для каждого шаблона есть словарь известных полей PARAM_FIELDS.
// Всё, чего нет в словаре, но есть в hero.abilities[slot].params, рендерится
// в секции "Прочие params" — чтобы не терять данные при сохранении.
// Шаблон (template) — readonly: смена шаблона меняет боевую логику,
// это не редактор params.

const SLOTS = [
  { key: 'passive', label: 'Пассив', editable: false },
  { key: 'lmb', label: 'ЛКМ (LMB)', editable: true },
  { key: 'rmb', label: 'ПКМ (RMB)', editable: true },
  { key: 'q', label: 'Q', editable: true },
  { key: 'e', label: 'E', editable: true },
  { key: 'f', label: 'F (Ульта)', editable: true }
];

const PARAM_FIELDS = {
  arc: [
    { key: 'arcDeg', label: 'Дуга, °', type: 'number', min: 1, max: 360, step: 1 },
    { key: 'range', label: 'Дальность', type: 'number', min: 0.1, step: 0.1 },
    { key: 'damageMult', label: 'Множитель урона', type: 'number', min: 0, step: 0.05 }
  ],
  cone: [
    { key: 'arcDeg', label: 'Дуга, °', type: 'number', min: 1, max: 360, step: 1 },
    { key: 'range', label: 'Дальность', type: 'number', min: 0.1, step: 0.1 },
    { key: 'damage', label: 'Урон', type: 'number', min: 0, step: 1 },
    { key: 'burnDps', label: 'Горение, DPS', type: 'number', min: 0, step: 1 },
    { key: 'burnDur', label: 'Горение, сек', type: 'number', min: 0, step: 0.5 },
    { key: 'stunDur', label: 'Оглушение, сек', type: 'number', min: 0, step: 0.1 },
    { key: 'knockback', label: 'Отбрасывание', type: 'number', min: 0, step: 1 },
    { key: 'cooldown', label: 'КД, сек', type: 'number', min: 0, step: 0.5 },
    { key: 'manaCost', label: 'Мана', type: 'number', min: 0, step: 1 },
    { key: 'ult', label: 'Ультимейт (bool)', type: 'boolean' },
    { key: 'unlockLevel', label: 'Уровень открытия', type: 'int', min: 1, max: 15, step: 1 }
  ],
  projectile: [
    { key: 'range', label: 'Дальность', type: 'number', min: 0.1, step: 0.1 },
    { key: 'damage', label: 'Урон', type: 'number', min: 0, step: 1 },
    { key: 'cooldown', label: 'КД, сек', type: 'number', min: 0, step: 0.5 },
    { key: 'manaCost', label: 'Мана', type: 'number', min: 0, step: 1 }
  ],
  shield: [
    { key: 'shieldAmount', label: 'Щит', type: 'number', min: 0, step: 1 },
    { key: 'duration', label: 'Длительность, сек', type: 'number', min: 0, step: 0.5 },
    { key: 'cooldown', label: 'КД, сек', type: 'number', min: 0, step: 0.5 },
    { key: 'manaCost', label: 'Мана', type: 'number', min: 0, step: 1 }
  ],
  toggle: [
    { key: 'steelBonusVs', label: 'Сталь: тип', type: 'select', options: ['humanoid', 'monster'] },
    { key: 'silverBonusVs', label: 'Серебро: тип', type: 'select', options: ['humanoid', 'monster'] },
    { key: 'bonusMult', label: 'Множитель бонуса', type: 'number', min: 0, step: 0.05 },
    { key: 'cooldown', label: 'КД, сек', type: 'number', min: 0, step: 0.5 },
    { key: 'manaCost', label: 'Мана', type: 'number', min: 0, step: 1 }
  ]
};

export class AbilitiesEditor {
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this.hero = null;
    this._buildEmpty();
  }

  _buildEmpty() {
    this.root.innerHTML =
      '<div class="section-title">Abilities</div>' +
      '<div class="editor-hint">Выбери героя, чтобы редактировать способности.</div>';
  }

  render(hero) {
    this.hero = hero;
    this._build();
  }

  _build() {
    const hero = this.hero;
    if (!hero) { this._buildEmpty(); return; }

    this.root.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = 'Abilities';
    this.root.appendChild(title);

    for (const slot of SLOTS) {
      const ab = hero.abilities ? hero.abilities[slot.key] : null;
      if (!ab) continue;
      this.root.appendChild(this._buildCard(slot, ab));
    }
  }

  _emit(slotKey, ab) {
    if (this.onChange) this.onChange(slotKey, ab);
  }

  _buildCard(slot, ab) {
    const card = document.createElement('div');
    card.className = 'ability-card';

    const head = document.createElement('div');
    head.className = 'ability-head';
    const slotBadge = document.createElement('span');
    slotBadge.className = 'abi-slot';
    slotBadge.textContent = slot.label;
    const nameEl = document.createElement('span');
    nameEl.className = 'abi-name';
    nameEl.textContent = ab.name || ab.id || '—';
    const tplEl = document.createElement('span');
    tplEl.className = 'abi-tpl';
    tplEl.textContent = ab.template || '—';
    head.appendChild(slotBadge);
    head.appendChild(nameEl);
    head.appendChild(tplEl);
    card.appendChild(head);

    card.appendChild(this._textField('ID', ab.id || '', (v) => {
      ab.id = v;
      this._emit(slot.key, ab);
    }));

    card.appendChild(this._textField('Имя', ab.name || '', (v) => {
      ab.name = v;
      this._emit(slot.key, ab);
    }));

    card.appendChild(this._textField('Описание', ab.description || '', (v) => {
      ab.description = v;
      this._emit(slot.key, ab);
    }, 'textarea'));

    card.appendChild(this._textField('VFX', ab.vfx || '', (v) => {
      ab.vfx = v || null;
      this._emit(slot.key, ab);
    }));

    card.appendChild(this._textField('Animation', ab.animation || '', (v) => {
      ab.animation = v || null;
      this._emit(slot.key, ab);
    }));

    if (slot.editable) {
      card.appendChild(this._buildParams(ab, slot.key));
    } else {
      const note = document.createElement('div');
      note.className = 'editor-hint';
      note.style.marginTop = '8px';
      note.textContent = 'Пассив (passive_timer) — редактирование в Phase 3c.';
      card.appendChild(note);
    }

    return card;
  }

  _textField(label, value, onInput, kind) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    wrap.appendChild(lbl);

    let el;
    if (kind === 'textarea') {
      el = document.createElement('textarea');
      el.rows = 3;
      el.value = value;
    } else {
      el = document.createElement('input');
      el.type = 'text';
      el.value = value;
    }
    el.addEventListener('input', () => onInput(el.value));
    wrap.appendChild(el);
    return wrap;
  }

  _buildParams(ab, slotKey) {
    const wrap = document.createElement('div');
    ab.params = ab.params || {};
    const known = PARAM_FIELDS[ab.template] || [];

    const title = document.createElement('div');
    title.className = 'param-title';
    title.textContent = 'Params (' + (ab.template || '—') + ')';
    wrap.appendChild(title);

    const knownKeys = new Set();
    for (const f of known) {
      knownKeys.add(f.key);
      wrap.appendChild(this._paramField(ab, slotKey, f));
    }

    const extra = Object.keys(ab.params).filter(k => !knownKeys.has(k));
    if (extra.length > 0) {
      const extraTitle = document.createElement('div');
      extraTitle.className = 'param-title';
      extraTitle.textContent = 'Прочие params';
      wrap.appendChild(extraTitle);
      for (const k of extra) {
        wrap.appendChild(this._extraParamField(ab, slotKey, k));
      }
    }

    return wrap;
  }

  _paramField(ab, slotKey, f) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = f.label;
    wrap.appendChild(lbl);

    const current = ab.params[f.key];
    let el;

    if (f.type === 'boolean') {
      el = document.createElement('input');
      el.type = 'checkbox';
      el.checked = !!current;
      el.addEventListener('change', () => {
        ab.params[f.key] = !!el.checked;
        this._emit(slotKey, ab);
      });
    } else if (f.type === 'select') {
      el = document.createElement('select');
      const opts = f.options || [];
      if (current !== undefined && !opts.includes(current)) {
        const o = document.createElement('option');
        o.value = String(current);
        o.textContent = String(current) + ' (текущее)';
        el.appendChild(o);
      }
      for (const o of opts) {
        const opt = document.createElement('option');
        opt.value = o;
        opt.textContent = o;
        el.appendChild(opt);
      }
      el.value = current !== undefined ? String(current) : (opts[0] || '');
      el.addEventListener('change', () => {
        ab.params[f.key] = el.value;
        this._emit(slotKey, ab);
      });
    } else {
      el = document.createElement('input');
      el.type = 'number';
      if (f.min !== undefined) el.min = String(f.min);
      if (f.max !== undefined) el.max = String(f.max);
      el.step = String(f.step ?? 1);
      el.value = (current !== undefined && current !== null) ? String(current) : '';
      el.addEventListener('input', () => {
        const raw = el.value;
        if (raw === '') return;
        const v = f.type === 'int' ? parseInt(raw, 10) : parseFloat(raw);
        if (!isFinite(v)) return;
        ab.params[f.key] = v;
        this._emit(slotKey, ab);
      });
    }

    wrap.appendChild(el);
    return wrap;
  }

  _extraParamField(ab, slotKey, key) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = key + ' (custom)';
    wrap.appendChild(lbl);

    const current = ab.params[key];
    let el;

    if (typeof current === 'boolean') {
      el = document.createElement('input');
      el.type = 'checkbox';
      el.checked = current;
      el.addEventListener('change', () => {
        ab.params[key] = !!el.checked;
        this._emit(slotKey, ab);
      });
    } else if (typeof current === 'number') {
      el = document.createElement('input');
      el.type = 'number';
      el.step = '1';
      el.value = String(current);
      el.addEventListener('input', () => {
        const raw = el.value;
        if (raw === '') return;
        const v = parseFloat(raw);
        if (!isFinite(v)) return;
        ab.params[key] = v;
        this._emit(slotKey, ab);
      });
    } else {
      el = document.createElement('input');
      el.type = 'text';
      el.value = current === undefined || current === null ? '' : String(current);
      el.addEventListener('input', () => {
        ab.params[key] = el.value;
        this._emit(slotKey, ab);
      });
    }

    wrap.appendChild(el);
    return wrap;
  }
}
