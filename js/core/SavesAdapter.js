// SavesAdapter — отдельная папка saves/ (корень репозитория), независимая
// от папки heroes/. FileSystemDirectoryHandle не даёт .parent, поэтому
// пользователь выбирает saves/ отдельным пикером.
//
// Формат хранения: saves/<heroId>/<YYYY-MM-DDTHH-MM-SS>.json
// Лимит MAX_VERSIONS на героя, старые вытесняются.

const MAX_VERSIONS = 20;

export class SavesAdapter {
  constructor() {
    this.dirHandle = null;
    this.folderName = '';
  }

  isSupported() {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  hasFolder() {
    return !!this.dirHandle;
  }

  async pickFolder() {
    if (!this.isSupported()) throw new Error('File System Access API не поддерживается');
    this.dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.folderName = this.dirHandle.name;
    if (this.dirHandle.queryPermission) {
      const perm = await this.dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && this.dirHandle.requestPermission) {
        await this.dirHandle.requestPermission({ mode: 'readwrite' });
      }
    }
  }

  async listVersions(heroId) {
    if (!this.dirHandle) return [];
    let heroDir;
    try {
      heroDir = await this.dirHandle.getDirectoryHandle(heroId, { create: false });
    } catch (e) {
      return [];
    }
    const names = [];
    for await (const [name, handle] of heroDir.entries()) {
      if (handle.kind !== 'file') continue;
      if (!name.endsWith('.json')) continue;
      names.push(name);
    }
    names.sort().reverse();
    return names.map(n => ({ name: n, ts: this._parseTs(n) }));
  }

  async readVersion(heroId, filename) {
    if (!this.dirHandle) throw new Error('Папка saves не выбрана');
    const heroDir = await this.dirHandle.getDirectoryHandle(heroId, { create: false });
    const fh = await heroDir.getFileHandle(filename);
    const file = await fh.getFile();
    const text = await file.text();
    return JSON.parse(text);
  }

  async writeVersion(heroId, data) {
    if (!this.dirHandle) return null;
    const heroDir = await this.dirHandle.getDirectoryHandle(heroId, { create: true });
    const filename = this._makeFilename();
    const fh = await heroDir.getFileHandle(filename, { create: true });
    const writable = await fh.createWritable();
    const text = JSON.stringify(data, null, 2) + '\n';
    await writable.write(text);
    await writable.close();
    await this._prune(heroDir);
    return filename;
  }

  async _prune(heroDir) {
    const names = [];
    for await (const [name, handle] of heroDir.entries()) {
      if (handle.kind !== 'file') continue;
      if (!name.endsWith('.json')) continue;
      names.push(name);
    }
    if (names.length <= MAX_VERSIONS) return;
    names.sort();
    const toRemove = names.slice(0, names.length - MAX_VERSIONS);
    for (const n of toRemove) {
      try { await heroDir.removeEntry(n); } catch (e) { /* ignore */ }
    }
  }

  _makeFilename() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      'T' + pad(d.getHours()) + '-' + pad(d.getMinutes()) + '-' + pad(d.getSeconds()) + '.json';
  }

  _parseTs(name) {
    const m = name.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})\.json$/);
    if (!m) return 0;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
  }
}
