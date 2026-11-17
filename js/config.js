import balance from '../../data/balance.json';

export const BUILD_VERSION = '0.26.0';

export const MAP_W = 160;
export const MAP_H = 160;
export const TILE_X = 32;
export const TILE_Y = 16;

export const HEIGHT_STEP = 1;
export const MAX_HEIGHT = 3;

export const CAMERA = {
  fov: 45, near: 0.1, far: 300,
  azimuth: Math.PI / 4,
  elevation: 50 * Math.PI / 180,
  zoomLevels: [12, 18, 26],
  defaultZoom: 1,
  followLerp: 6,
  edgePanSpeed: 40,
  edgeMargin: 24,
  groundClearance: 3
};

export const UNIT = { radius: 0.4, height: 1.8, speed: 6, color: 0x4a90d9 };

export const WORLD = {
  background: 0x0d1117, fogColor: 0x0d1117, fogNear: 60, fogFar: 140
};

export const DAYNIGHT = {
  period: 360,
  day: { background: 0x1a2030, dirColor: 0xffe0b0, dirIntensity: 1.1, hemiSky: 0xbfd4ff, hemiGround: 0x2a1f14, hemiIntensity: 0.7 },
  night: { background: 0x05070d, dirColor: 0x6a7a9a, dirIntensity: 0.35, hemiSky: 0x3a4a70, hemiGround: 0x101018, hemiIntensity: 0.35 },
  debugFastForward: 20, debugFastKey: 'KeyT'
};

export const COMBAT = { abilityDebounce: 0.05, defaultAttackDamage: 30 };
export const VFX = { hitFlashDur: 0.12, arcDur: 0.16, burstDur: 0.4, ringDur: 0.45, burstCount: 8 };
export const LOADOUT = { slots: 5, storageKey: 'ashveil_save_v1' };

// Экспортируем данные из balance.json под старыми именами
export const PROGRESSION = balance.progression;
export const MINIONS = balance.minions;
export const DASH = balance.dash;
export const GAMEPLAY = balance.gameplay;
export const BOSS = balance.boss;
