// Минимальный draft-07 subset под hero.schema.json:
// $ref, type, required, properties, enum, pattern, minLength,
// minimum, maximum, items, minItems, maxItems.
// Не валидирует additionalProperties, allOf/anyOf/oneOf, format —
// их нет в схеме. Возвращает массив ошибок [{path, message}].

export class SchemaValidator {
  constructor(schema) {
    this.schema = schema;
  }

  validate(data) {
    const errors = [];
    this._check(data, this.schema, '', errors);
    return errors;
  }

  _resolveRef(ref) {
    if (typeof ref !== 'string' || !ref.startsWith('#/')) return null;
    const parts = ref.slice(2).split('/');
    let cur = this.schema;
    for (const p of parts) {
      if (!cur || typeof cur !== 'object') return null;
      cur = cur[p];
    }
    return cur;
  }

  _check(data, schema, path, errors) {
    if (!schema || typeof schema !== 'object') return;

    if (schema.$ref) {
      const resolved = this._resolveRef(schema.$ref);
      if (resolved) this._check(data, resolved, path, errors);
      return;
    }

    if (schema.type !== undefined) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!this._matchesAnyType(data, types)) {
        errors.push({
          path: path || '/',
          message: 'Ожидался тип: ' + types.join(' | ') + ', получен: ' + this._typeOf(data)
        });
        return;
      }
    }

    if (schema.enum !== undefined) {
      if (!schema.enum.some(v => this._deepEqual(v, data))) {
        errors.push({ path: path || '/', message: 'Значение не из списка: ' + JSON.stringify(schema.enum) });
      }
    }

    if (typeof data === 'string') {
      if (schema.minLength !== undefined && data.length < schema.minLength) {
        errors.push({ path, message: 'Длина < ' + schema.minLength });
      }
      if (schema.pattern !== undefined) {
        try {
          if (!new RegExp(schema.pattern).test(data)) {
            errors.push({ path, message: 'Не соответствует pattern: ' + schema.pattern });
          }
        } catch (e) { /* regex в схеме кривой — пропуск */ }
      }
    }

    if (typeof data === 'number') {
      if (schema.minimum !== undefined && data < schema.minimum) {
        errors.push({ path, message: 'Значение < ' + schema.minimum });
      }
      if (schema.maximum !== undefined && data > schema.maximum) {
        errors.push({ path, message: 'Значение > ' + schema.maximum });
      }
    }

    if (Array.isArray(data)) {
      if (schema.minItems !== undefined && data.length < schema.minItems) {
        errors.push({ path, message: 'Элементов < ' + schema.minItems + ' (сейчас ' + data.length + ')' });
      }
      if (schema.maxItems !== undefined && data.length > schema.maxItems) {
        errors.push({ path, message: 'Элементов > ' + schema.maxItems + ' (сейчас ' + data.length + ')' });
      }
      if (schema.items !== undefined) {
        for (let i = 0; i < data.length; i++) {
          this._check(data[i], schema.items, (path || '') + '[' + i + ']', errors);
        }
      }
    }

    if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
      if (schema.required) {
        for (const key of schema.required) {
          if (!(key in data)) {
            errors.push({ path: (path || '') + '/' + key, message: 'Обязательное поле отсутствует' });
          }
        }
      }
      if (schema.properties) {
        for (const key of Object.keys(schema.properties)) {
          if (key in data) {
            this._check(data[key], schema.properties[key], (path || '') + '/' + key, errors);
          }
        }
      }
    }
  }

  _typeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v;
  }

  _matchesAnyType(v, types) {
    for (const t of types) {
      if (t === 'null' && v === null) return true;
      if (t === 'array' && Array.isArray(v)) return true;
      if (t === 'object' && v !== null && typeof v === 'object' && !Array.isArray(v)) return true;
      if (t === 'integer' && typeof v === 'number' && Number.isInteger(v)) return true;
      if (t === 'number' && typeof v === 'number') return true;
      if (t === 'string' && typeof v === 'string') return true;
      if (t === 'boolean' && typeof v === 'boolean') return true;
    }
    return false;
  }

  _deepEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
}
