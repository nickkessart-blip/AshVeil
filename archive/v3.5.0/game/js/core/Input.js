export class Input{
 constructor(dom){this.dom=dom;this.keys={};this.pressed=new Set();this.clicked=new Set();this.mouseButtons={left:false,right:false};this.mouse={x:innerWidth/2,y:innerHeight/2};this._wheel=0;this.listeners=[];
 this.listen(window,'keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(!this.keys[e.code])this.pressed.add(e.code);this.keys[e.code]=true;if(['Tab','Space','F3'].includes(e.code))e.preventDefault();});
 this.listen(window,'keyup',e=>this.keys[e.code]=false);this.listen(document,'mousemove',e=>{this.mouse.x=e.clientX;this.mouse.y=e.clientY;});
 this.listen(dom,'mousedown',e=>{const key=e.button===0?'left':e.button===2?'right':null;if(key){this.mouseButtons[key]=true;this.clicked.add(key);}});this.listen(window,'mouseup',e=>{if(e.button===0)this.mouseButtons.left=false;if(e.button===2)this.mouseButtons.right=false;});this.listen(dom,'contextmenu',e=>e.preventDefault());this.listen(dom,'wheel',e=>{this._wheel+=Math.sign(e.deltaY);e.preventDefault();},{passive:false});this.listen(window,'blur',()=>this.reset());this.listen(document,'visibilitychange',()=>{if(document.hidden)this.reset();});}
 listen(target,name,fn,opts){target.addEventListener(name,fn,opts);this.listeners.push(()=>target.removeEventListener(name,fn,opts));}
 isDown(key){return !!this.keys[key];}wasPressed(key){return this.pressed.has(key);}isMouseDown(key){return this.mouseButtons[key];}wasClicked(key){return this.clicked.has(key);}getMouse(){return this.mouse;}consumeWheel(){const n=this._wheel;this._wheel=0;return n;}
 clearActions(){this.clicked.clear();this.pressed.clear();this.mouseButtons.left=this.mouseButtons.right=false;}
 endFrame(){this.clicked.clear();this.pressed.clear();}reset(){this.keys={};this.clearActions();this._wheel=0;}dispose(){this.listeners.forEach(f=>f());this.reset();}
}
