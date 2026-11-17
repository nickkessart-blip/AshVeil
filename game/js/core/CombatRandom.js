let state=1;
export function setCombatSeed(seed){state=Number(seed)>>>0;return state;}
export function combatRandom(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
