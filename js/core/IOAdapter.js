// File System Access API: чтение и запись JSON героев прямо в
// game/js/data/heroes/ без сервера.
// Поддержка: Chrome 86+, Edge 86+, Opera, Vivaldi, Arc.
// Firefox/Safari — isSupported() === false.

export class IOAdapter {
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
    if (!this.isSupported()) {
      throw new Error('File System Access API не поддерживается в этом браузере');
    }
    this.dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.folderName = this.dirHandle.name;
    if (this.dirHandle.queryPermission) {
      const perm = await this.dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && this.dirHandle.requestPermission) {
        await this.dirHandle.requestPermission({ mode: 'readwrite' });
      }
    }
  }

  async listHeroFiles() {
    if (!this.dirHandle) throw new Error('Папка не выбрана');
    const names = [];
    for await (const [name, handle] of this.dirHandle.entries()) {
      if (handle.kind !== 'file') continue;
      if (!name.endsWith('.json')) continue;
      names.push(name);
    }
    names.sort();
    return names;
  }

  async readHero(filename) {
    if (!this.dirHandle) throw new Error('Папка не выбрана');
    const fh = await this.dirHandle.getFileHandle(filename);
    const file = await fh.getFile();
    const text = await file.text();
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error('Невалидный JSON в ' + filename + ': ' + e.message);
    }
  }

  async writeHero(filename, data) {
    if (!this.dirHandle) throw new Error('Папка не выбрана');
    if (!filename.endsWith('.json')) filename += '.json';
    const fh = await this.dirHandle.getFileHandle(filename, { create: true });
    const writable = await fh.createWritable();
    const text = JSON.stringify(data, null, 2) + '\n';
    await writable.write(text);
    await writable.close();
  }
}
