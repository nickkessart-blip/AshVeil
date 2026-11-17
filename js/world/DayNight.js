import * as THREE from 'three';
import { DAYNIGHT } from '../config.js';

// Визуальный цикл день/ночь.
// Фазы логически бинарные (день/ночь — 3 мин каждая), но цвета
// интерполируются по косинусу для плавных переходов.
// Баффы Phase 5 навесятся снаружи через isDay().

export class DayNight {
  constructor() {
    this.period = DAYNIGHT.period;
    this.time = 0;

    this._bgDay = new THREE.Color(DAYNIGHT.day.background);
    this._bgNight = new THREE.Color(DAYNIGHT.night.background);

    this._dirDay = new THREE.Color(DAYNIGHT.day.dirColor);
    this._dirNight = new THREE.Color(DAYNIGHT.night.dirColor);

    this._hemiSkyDay = new THREE.Color(DAYNIGHT.day.hemiSky);
    this._hemiSkyNight = new THREE.Color(DAYNIGHT.night.hemiSky);

    this._hemiGndDay = new THREE.Color(DAYNIGHT.day.hemiGround);
    this._hemiGndNight = new THREE.Color(DAYNIGHT.night.hemiGround);

    this._tmp = new THREE.Color();
  }

  update(dt) {
    this.time = (this.time + dt) % this.period;
  }

  // 0 = глубокая ночь, 1 = полдень. Плавно по косинусу.
  getDayFactor() {
    const phase = (this.time / this.period) * Math.PI * 2;
    return (Math.cos(phase) + 1) * 0.5;
  }

  // Бинарная фаза для игровых баффов (Phase 5).
  isDay() {
    return this.time < this.period / 2;
  }

  // Секунд до смены фазы.
  secondsToPhaseChange() {
    const half = this.period / 2;
    return this.isDay() ? half - this.time : this.period - this.time;
  }

  applyTo(engine) {
    const f = this.getDayFactor();

    this._tmp.copy(this._bgNight).lerp(this._bgDay, f);
    engine.scene.background.copy(this._tmp);
    if (engine.scene.fog) engine.scene.fog.color.copy(this._tmp);

    this._tmp.copy(this._dirNight).lerp(this._dirDay, f);
    engine.dirLight.color.copy(this._tmp);
    engine.dirLight.intensity =
      DAYNIGHT.night.dirIntensity +
      (DAYNIGHT.day.dirIntensity - DAYNIGHT.night.dirIntensity) * f;

    this._tmp.copy(this._hemiSkyNight).lerp(this._hemiSkyDay, f);
    engine.hemiLight.color.copy(this._tmp);

    this._tmp.copy(this._hemiGndNight).lerp(this._hemiGndDay, f);
    engine.hemiLight.groundColor.copy(this._tmp);

    engine.hemiLight.intensity =
      DAYNIGHT.night.hemiIntensity +
      (DAYNIGHT.day.hemiIntensity - DAYNIGHT.night.hemiIntensity) * f;
  }
}
