import * as THREE from 'three';
import { DAYNIGHT } from '../config.js';

// v3.3 reference rebuild: Empire City uses one persistent overcast / dusk
// lighting setup. The earlier fantasy-style day/night cycle was not part of
// the visual language we are recreating.
export class DayNight {
  constructor() {
    this.period = DAYNIGHT.period;
    this.time = 0;
    this._bg = new THREE.Color(DAYNIGHT.day.background);
    this._dir = new THREE.Color(DAYNIGHT.day.dirColor);
    this._sky = new THREE.Color(DAYNIGHT.day.hemiSky);
    this._gnd = new THREE.Color(DAYNIGHT.day.hemiGround);
  }

  update(_dt) {
    this.time = 0;
  }

  getDayFactor() { return 1; }
  isDay() { return true; }
  secondsToPhaseChange() { return Infinity; }

  applyTo(engine) {
    engine.scene.background.copy(this._bg);
    if (engine.scene.fog) engine.scene.fog.color.copy(this._bg);
    engine.dirLight.color.copy(this._dir);
    engine.dirLight.intensity = DAYNIGHT.day.dirIntensity;
    engine.hemiLight.color.copy(this._sky);
    engine.hemiLight.groundColor.copy(this._gnd);
    engine.hemiLight.intensity = DAYNIGHT.day.hemiIntensity;
  }
}
