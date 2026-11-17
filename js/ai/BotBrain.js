export class Node {
  tick(ctx) { return 'failure'; }
}

export class Selector extends Node {
  constructor(children) { super(); this.children = children; }
  tick(ctx) {
    for (const child of this.children) {
      const res = child.tick(ctx);
      if (res !== 'failure') return res;
    }
    return 'failure';
  }
}

export class Sequence extends Node {
  constructor(children) { super(); this.children = children; }
  tick(ctx) {
    for (const child of this.children) {
      const res = child.tick(ctx);
      if (res !== 'success') return res;
    }
    return 'success';
  }
}

export class Condition extends Node {
  constructor(fn) { super(); this.fn = fn; }
  tick(ctx) { return this.fn(ctx) ? 'success' : 'failure'; }
}

export class Action extends Node {
  constructor(fn) { super(); this.fn = fn; }
  tick(ctx) {
    const res = this.fn(ctx);
    return res === undefined ? 'success' : res;
  }
}

export function createBotTree() {
  return new Selector([
    new Sequence([
      new Condition(c => c.bot.hp / c.bot.maxHp < 0.3),
      new Condition(c => c.target !== null),
      new Action(c => {
        const b = c.bot;
        const dirX = b.position.x - c.target.position.x;
        const dirZ = b.position.z - c.target.position.z;
        const len = Math.hypot(dirX, dirZ) || 1;
        b._facing.set(dirX / len, 0, dirZ / len);
        b.mesh.rotation.y = Math.atan2(b._facing.x, b._facing.z);
        const nx = b.position.x + b._facing.x * b.speed * c.dt;
        const nz = b.position.z + b._facing.z * b.speed * c.dt;
        if (b.canMoveTo(nx, nz, c.allUnits, c.heightmap)) {
          b.position.x = nx;
          b.position.z = nz;
        }
      })
    ]),
    new Sequence([
      new Condition(c => c.target !== null),
      new Condition(c => c.distToTarget <= c.bot.stats.attackRange),
      new Condition(c => c.bot.attackCooldown <= 0),
      new Action(c => {
        const b = c.bot;
        b._facing.set(c.target.position.x - b.position.x, 0, c.target.position.z - b.position.z).normalize();
        b.mesh.rotation.y = Math.atan2(b._facing.x, b._facing.z);
        b.tryCastAbility('lmb', b._facing, c.executor);
        b.attackCooldown = 1.2;
      })
    ]),
    new Sequence([
      new Condition(c => c.target !== null),
      new Action(c => {
        const b = c.bot;
        b._facing.set(c.target.position.x - b.position.x, 0, c.target.position.z - b.position.z).normalize();
        b.mesh.rotation.y = Math.atan2(b._facing.x, b._facing.z);
        const nx = b.position.x + b._facing.x * b.speed * c.dt;
        const nz = b.position.z + b._facing.z * b.speed * c.dt;
        if (b.canMoveTo(nx, nz, c.allUnits, c.heightmap)) {
          b.position.x = nx;
          b.position.z = nz;
        }
      })
    ]),
    new Action(c => {
      const b = c.bot;
      if (b.wpIndex < b.waypoints.length) {
        const wp = b.waypoints[b.wpIndex];
        const dx = wp[0] - b.position.x;
        const dz = wp[1] - b.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 1.5) {
          b.wpIndex++;
        } else {
          b._facing.set(dx, 0, dz).normalize();
          b.mesh.rotation.y = Math.atan2(b._facing.x, b._facing.z);
          const nx = b.position.x + (dx / dist) * b.speed * c.dt;
          const nz = b.position.z + (dz / dist) * b.speed * c.dt;

          if (b.canMoveTo(nx, nz, c.allUnits, c.heightmap)) {
            b.position.x = nx;
            b.position.z = nz;
          } else {
            const sideX = b.position.x + (dz / dist) * b.speed * c.dt;
            const sideZ = b.position.z - (dx / dist) * b.speed * c.dt;
            if (b.canMoveTo(sideX, sideZ, c.allUnits, c.heightmap)) {
              b.position.x = sideX;
              b.position.z = sideZ;
            }
          }
        }
      }
    })
  ]);
}
