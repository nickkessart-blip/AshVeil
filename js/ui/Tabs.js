export class Tabs {
  constructor({ onSwitch }) {
    this.onSwitch = onSwitch;
    this.current = 'meta';
    document.querySelectorAll('.tab').forEach(t => {
      if (t.disabled) return;
      t.addEventListener('click', () => {
        this.current = t.dataset.tab;
        this.onSwitch(this.current);
      });
    });
  }
}
