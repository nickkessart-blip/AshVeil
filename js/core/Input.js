// Ввод: клавиатура + мышь (без pointer lock).
// mouse.x/y — экранные пиксели. Курсор свободен, но системный скрыт на канвасе.
// Камера наводится лучом от camera через позицию курсора.

export class Input {
  constructor(domElement) {
    this.dom = domElement;
    this.keys = Object.create(null);
    this.mouseButtons = { left: false, right: false };
    this.mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this._wheel = 0;

    this._onKeyDown = (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Tab') e.preventDefault();
    };
    this._onKeyUp = (e) => {
      this.keys[e.code] = false;
    };
    this._onMouseMove = (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    };
    this._onMouseDown = (e) => {
      if (e.button === 0) this.mouseButtons.left = true;
      if (e.button === 2) this.mouseButtons.right = true;
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouseButtons.left = false;
      if (e.button === 2) this.mouseButtons.right = false;
    };
    this._onWheel = (e) => {
      this._wheel += Math.sign(e.deltaY);
      e.preventDefault();
    };
    this._onContext = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('mousedown', this._onMouseDown);
    document.addEventListener('mouseup', this._onMouseUp);
    this.dom.addEventListener('wheel', this._onWheel, { passive: false });
    this.dom.addEventListener('contextmenu', this._onContext);
  }

  isDown(code) { return !!this.keys[code]; }
  isMouseDown(b) { return !!this.mouseButtons[b]; }

  consumeWheel() {
    const w = this._wheel;
    this._wheel = 0;
    return w;
  }

  getMouse() { return this.mouse; }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('mousedown', this._onMouseDown);
    document.removeEventListener('mouseup', this._onMouseUp);
    this.dom.removeEventListener('wheel', this._onWheel);
    this.dom.removeEventListener('contextmenu', this._onContext);
  }
}
