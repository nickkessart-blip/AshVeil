export function coreProtected(faction,towers){
  return !['top','mid','bot'].some(lane=>{const line=towers.filter(t=>t.faction===faction&&t.lane===lane);return line.length>=2&&line.every(t=>t.hp<=0);});
}
export function resolveTimeout(blue,red,blueScore,redScore){
 const delta=blue.hp/blue.maxHp-red.hp/red.maxHp;
 if(Math.abs(delta)>.001)return{winner:delta>0?'blue':'red',reason:'core-health'};
 if(blueScore!==redScore)return{winner:blueScore>redScore?'blue':'red',reason:'team-score'};
 return{winner:null,reason:'draw'};
}
