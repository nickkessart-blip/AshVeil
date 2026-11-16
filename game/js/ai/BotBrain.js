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

// Movement decisions remain an explicit behavior tree. Skill decisions are
// prepared by Bot before this tree runs, at the data-defined think interval.
export function createBotTree(){
 return new Selector([
  new Sequence([new Condition(c=>c.stunned),new Action(()=>{})]),
  new Sequence([new Condition(c=>c.bot.retreating),new Action(c=>c.retreat())]),
  new Sequence([new Condition(c=>!!c.bot.target),new Action(c=>c.engage())]),
  new Action(c=>c.advance())
 ]);
}
