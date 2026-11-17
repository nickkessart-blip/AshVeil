import balance from './generated/balance-data.js';

export const BUILD_VERSION = '3.6.0-portable';

export const MAP_W = 160;
export const MAP_H = 160;
export const TILE_X = 32;
export const TILE_Y = 16;

export const HEIGHT_STEP = 1;
export const MAX_HEIGHT = 3;

// Source-fidelity camera: a little tighter and steeper than the prototype,
// closer to Shards of War's top-down shooter readability.
export const CAMERA = {
  fov: 42, near: 0.1, far: 320,
  azimuth: Math.PI / 4,
  elevation: 58 * Math.PI / 180,
  zoomLevels: [18.5, 23, 28, 34],
  defaultZoom: 1,
  followLerp: 8,
  edgePanSpeed: 40,
  edgeMargin: 24,
  groundClearance: 3
};

export const UNIT = { radius: 0.4, height: 1.8, speed: 6, color: 0x4a90d9 };

// Dark ruined-city palette with cold blue / hostile orange-red accents.
export const WORLD = {
  background: 0x17181a,
  fogColor: 0x202124,
  fogNear: 82,
  fogFar: 170
};

export const DAYNIGHT = {
  period: 480,
  day: {
    background: 0x252629,
    dirColor: 0xffe9d4,
    dirIntensity: 2.7,
    hemiSky: 0xb4c7d0,
    hemiGround: 0x586669,
    hemiIntensity: 1.9
  },
  night: {
    background: 0x101113,
    dirColor: 0x92a9bd,
    dirIntensity: 0.42,
    hemiSky: 0x35404a,
    hemiGround: 0x1a1513,
    hemiIntensity: 0.65
  },
  debugFastForward: 20,
  debugFastKey: 'KeyT'
};

export const MATCH = {
  teamSize: balance.match.teamSize,
  duration: balance.match.duration,
  sharedTeamXp: true,
  mvpWeights:balance.match.mvpWeights,
  loadoutUnlockLevels: [1, 3, 6, 9, 12, 15]
};

// We keep the internal data slots (q/e/f) for compatibility, but expose
// the original-style control scheme to the player.
export const CONTROLS = {
  basic: 'lmb',
  skill1: 'rmb',
  skill2: 'q',   // E
  skill3: 'e',   // Space
  ultimate: 'f', // R
  keySkill2: 'KeyE',
  keySkill3: 'Space',
  keyUltimate: 'KeyR'
};

export const COMBAT = { abilityDebounce: 0.05, defaultAttackDamage: 30 };
export const VFX = { hitFlashDur: 0.12, arcDur: 0.16, burstDur: 0.4, ringDur: 0.45, burstCount: 8 };
export const LOADOUT = { slots: 6, storageKey: 'ashveil_save_v1' };

// Data-driven balance exports.
export const PROGRESSION = balance.progression;
export const MINIONS = balance.minions;
export const DASH = balance.dash;
export const GAMEPLAY = balance.gameplay;
export const BOSS = balance.boss;

export const PROJECTILES=balance.projectiles;
export const AI=balance.ai;
export const PICKUPS=balance.pickups;
export const VISION=balance.vision;
export const STRUCTURES=balance.structures;
export const CAMPS=balance.camps;

export const TRAINING=balance.training;
export const TELEMETRY=balance.telemetry;
