import * as THREE from 'three';
import {mergeGeometries} from '../../vendor/utils/BufferGeometryUtils.js';
import { MAP_W, MAP_H } from '../config.js';

// Empire-City-inspired battlefield language reconstructed from surviving
// Shards of War screenshots: flat worn asphalt, concrete shoulders, ruined
// city blocks, emergency / military props and sparse cyan/orange technology.
// Geometry and textures are original procedural assets.
export class Map {
  constructor(scene, heightmap) {
    this.scene = scene;
    this.heightmap = heightmap;
    this.mesh = null;
    this.decor = new THREE.Group();
    this.decor.name = 'empire-city-arena';
    this.scene.add(this.decor);
    this.cutaway={screen:{value:new THREE.Vector2(-10000,-10000)},radius:{value:0},distance:{value:0}};
    this._build();
  }

  _build() {
    const segs = 90;
    const geo = new THREE.PlaneGeometry(MAP_W, MAP_H, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];

    const road = new THREE.Color(0x626e75);
    const roadDark = new THREE.Color(0x505f68);
    const shoulder = new THREE.Color(0x8b8c85);
    const concrete = new THREE.Color(0x707571);
    const rubble = new THREE.Color(0x4d4d48);
    const base = new THREE.Color(0x657276);

    const blueBase = { x: MAP_W * 0.20, z: MAP_H * 0.50 };
    const redBase = { x: MAP_W * 0.80, z: MAP_H * 0.50 };
    const topZ = MAP_H * 0.80;
    const botZ = MAP_H * 0.20;

    const distToSeg = (px, pz, x1, z1, x2, z2) => {
      const l2 = (x2 - x1) ** 2 + (z2 - z1) ** 2;
      if (l2 === 0) return Math.hypot(px - x1, pz - z1);
      let t = ((px - x1) * (x2 - x1) + (pz - z1) * (z2 - z1)) / l2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (x1 + t * (x2 - x1)), pz - (z1 + t * (z2 - z1)));
    };

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const hx = x + MAP_W / 2;
      const hz = z + MAP_H / 2;
      pos.setY(i, this.heightmap.getHeightAt(hx, hz));

      const dMid = distToSeg(hx, hz, blueBase.x, blueBase.z, redBase.x, redBase.z);
      const dTop = Math.min(
        distToSeg(hx, hz, blueBase.x, blueBase.z, blueBase.x, topZ),
        distToSeg(hx, hz, blueBase.x, topZ, redBase.x, topZ),
        distToSeg(hx, hz, redBase.x, topZ, redBase.x, redBase.z)
      );
      const dBot = Math.min(
        distToSeg(hx, hz, blueBase.x, blueBase.z, blueBase.x, botZ),
        distToSeg(hx, hz, blueBase.x, botZ, redBase.x, botZ),
        distToSeg(hx, hz, redBase.x, botZ, redBase.x, redBase.z)
      );
      const dLane = Math.min(dMid, dTop, dBot);
      const dBase = Math.min(
        Math.hypot(hx - blueBase.x, hz - blueBase.z),
        Math.hypot(hx - redBase.x, hz - redBase.z)
      );

      let c;
      if (dBase < 13.5) c = base.clone();
      else if (dLane < 4.2) c = road.clone();
      else if (dLane < 6.2) c = shoulder.clone();
      else if (this.heightmap.getHeightAt(hx, hz) > 0.42) c = rubble.clone();
      else c = concrete.clone();

      // Grimy, warm-grey breakup instead of clean neon surfaces.
      const n = Math.sin(hx * 0.41 + hz * 0.17) * 0.018 + Math.cos(hz * 0.57) * 0.012;
      c.offsetHSL(0, -0.03, n);
      if (dLane < 4.2 && Math.sin(hx * 0.19 + hz * 0.23) > 0.72) c.lerp(roadDark, 0.22);
      colors.push(c.r, c.g, c.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map:this._asphalt(), side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(MAP_W / 2, 0, MAP_H / 2);
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);

    this._buildRoadMarkings();
    this._buildBaseZones();
    this._buildRuins();
    this._buildStreetProps();
    this._buildBarricades();
    this._buildCurbs();
    this._buildDistricts();
    this._batchDecor();
  }

  _asphalt(){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');
    let seed=7124;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    ctx.fillStyle='#b5b3ae';ctx.fillRect(0,0,256,256);
    for(let i=0;i<18000;i++){const c=130+Math.floor(random()*80);ctx.fillStyle=`rgba(${c},${c},${c},.35)`;ctx.fillRect(random()*256,random()*256,1+random(),1+random());}
    ctx.strokeStyle='rgba(34,32,29,.28)';ctx.lineWidth=.7;
    for(let k=0;k<8;k++){let x=random()*256,y=random()*256;ctx.beginPath();ctx.moveTo(x,y);for(let j=0;j<7;j++){x+=(random()-.45)*25;y+=random()*22;ctx.lineTo(x,y);}ctx.stroke();}
    const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(48,48);texture.colorSpace=THREE.SRGBColorSpace;return texture;
  }

  _groundY(x, z, lift = 0.04) {
    return this.heightmap.getHeightAt(x, z) + lift;
  }

  _box(x, z, w, h, d, color, y = null, opacity = 1) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity })
    );
    m.position.set(x, y ?? this._groundY(x, z, h * 0.5), z);
    m.castShadow = h > 0.35;
    m.receiveShadow = true;
    this.decor.add(m);
    return m;
  }

  _glowBox(x, z, w, h, d, color, y) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.84 })
    );
    m.position.set(x, y, z);
    this.decor.add(m);
    return m;
  }

  _buildRoadMarkings() {
    const paint = 0x8e7a62;
    const faded = 0x756a5c;
    const midZ = MAP_H * 0.5;
    const topZ = MAP_H * 0.8;
    const botZ = MAP_H * 0.2;

    // Short broken lane stripes like city road paint, not glowing rails.
    for (let x = 38; x <= 122; x += 11) {
      this._box(x, midZ, 4.6, 0.025, 0.14, paint, this._groundY(x, midZ, 0.055), 0.62);
      this._box(x, topZ, 4.0, 0.025, 0.13, faded, this._groundY(x, topZ, 0.055), 0.50);
      this._box(x, botZ, 4.0, 0.025, 0.13, faded, this._groundY(x, botZ, 0.055), 0.50);
    }
    for (let z = 39; z <= 121; z += 11) {
      this._box(MAP_W * 0.2, z, 0.13, 0.025, 4.0, faded, this._groundY(MAP_W * 0.2, z, 0.055), 0.46);
      this._box(MAP_W * 0.8, z, 0.13, 0.025, 4.0, faded, this._groundY(MAP_W * 0.8, z, 0.055), 0.46);
    }

    // Orange hazard plates seen repeatedly in original screenshots.
    for (const [x, z, rot] of [[20, 70, 0], [20, 90, 0], [140, 70, 0], [140, 90, 0], [73, 31, 1], [87, 129, 1]]) {
      const p = this._box(x, z, 4.2, 0.04, 0.42, 0xd85b22, this._groundY(x, z, 0.07), 0.82);
      p.rotation.y = rot ? Math.PI / 2 : 0;
    }
  }

  _buildBaseZones() {
    const make = (x, z, teamColor, hostile = false) => {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(12.2, 12.8, 0.18, 24),
        new THREE.MeshLambertMaterial({ color: 0x575c5c })
      );
      pad.position.set(x, this._groundY(x, z, 0.08), z);
      pad.receiveShadow = true;
      this.decor.add(pad);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(10.4, 0.12, 5, 56),
        new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.5 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, this._groundY(x, z, 0.23), z);
      this.decor.add(ring);

      // Vertical force-fence panels near spawn, matching the blue wall language.
      const fenceX = hostile ? x + 12 : x - 12;
      for (let i = -2; i <= 2; i++) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 2.9, 4.8),
          new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.33 })
        );
        panel.position.set(fenceX, this._groundY(fenceX, z + i * 4.6, 1.55), z + i * 4.6);
        this.decor.add(panel);
      }
    };
    make(MAP_W * 0.2, MAP_H * 0.5, 0x42d7ff, false);
    make(MAP_W * 0.8, MAP_H * 0.5, 0xff5a2e, true);
  }

  _buildRuins() {
    const blocks = [
      [12, 18, 13, 8, 7], [17, 140, 11, 9, 8], [44, 104, 10, 6, 5],
      [48, 54, 8, 7, 6], [68, 14, 15, 8, 7], [70, 146, 14, 7, 6],
      [91, 13, 14, 7, 6], [94, 147, 15, 8, 7], [113, 105, 9, 7, 6],
      [58,65,8,8,4.8],[84,65,10,8,5.2],[106,65,8,8,4.6],
      [58,95,8,8,4.8],[84,95,10,8,5.2],[106,95,8,8,4.6],
      [114, 54, 10, 6, 5], [145, 19, 12, 9, 7], [145, 141, 13, 8, 8]
    ];
    blocks.forEach((b, i) => {
      const [x, z, w, d, h] = b;
      this.heightmap.addObstacle(x,z,w,d);
      const shell = this._box(x, z, w, h, d, i % 2 ? 0x292b2d : 0x333537, this._groundY(x, z, h * 0.5));
      shell.rotation.y = ((i % 5) - 2) * 0.055;
      // Window recesses, exposed roof plates and facade bands break up the blocks.
      for(let side of [-1,1])for(let k=-1;k<=1;k++){
        this._box(x+k*w*.25,z+side*(d*.5+.015),w*.14,1.15,.06,0x151c20,this._groundY(x,z,h*.57));
        this._box(x+k*w*.25,z+side*(d*.5+.05),w*.16,.12,.12,0x788080,this._groundY(x,z,h*.39));
      }
      this._box(x,z,w+.12,.18,d+.12,0x606665,this._groundY(x,z,h*.3));
      this._box(x-w*.2,z+d*.15,w*.45,.16,d*.42,0x747976,this._groundY(x,z,h+.05));
      for(let k=0;k<3;k++){const piece=this._box(x-w*.5-k*.6,z+d*.4,.5+k*.12,.25,.45,0x737570,this._groundY(x,z,.15));piece.rotation.y=k*.7;}


      // Missing upper corner / fallen slab gives a bombed-city silhouette.
      const slab = this._box(x + w * 0.42, z - d * 0.5, w * 0.5, 0.55, d * 0.5, 0x454444,
        this._groundY(x + w * 0.42, z - d * 0.5, 0.30));
      slab.rotation.set(0.18, 0.25, i % 2 ? 0.12 : -0.15);

      if (i % 3 === 0) {
        this._glowBox(x + (i % 2 ? -w * 0.3 : w * 0.3), z + d * 0.51, 0.18, 1.2, 2.5, 0xd9682e,
          this._groundY(x, z, h * 0.58));
      }
    });
  }

  _buildStreetProps() {
    // Original-looking wrecked utility / rescue vehicles made from primitives.
    const vehicle = (x, z, rot, bodyColor) => {
      const g = new THREE.Group();
      g.position.set(x, this._groundY(x, z), z);
      g.rotation.y = rot;
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.62, 1.55), new THREE.MeshLambertMaterial({ color: bodyColor }));
      chassis.position.y = 0.55;
      chassis.castShadow = true;
      g.add(chassis);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.72, 1.38), new THREE.MeshLambertMaterial({ color: 0x3d4245 }));
      cab.position.set(-0.72, 1.10, 0);
      g.add(cab);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.05), new THREE.MeshBasicMaterial({ color: 0x263945 }));
      glass.position.set(-1.37, 1.15, 0);
      g.add(glass);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.20, 12), new THREE.MeshLambertMaterial({ color: 0x111111 }));
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(sx * 1.05, 0.30, sz * 0.78);
        g.add(wheel);
      }
      this.decor.add(g);
    };
    vehicle(53, 69, 0.42, 0x5b4a32);
    vehicle(104, 91, -0.55, 0x4a4c4d);
    vehicle(74, 118, 1.25, 0x6b3a2d);
    vehicle(90, 42, -1.08, 0x4f544d);

    // Pipes / crates / rubble clusters.
    for (const [x, z] of [[38, 112], [45, 38], [118, 116], [121, 42], [67, 98], [98, 62]]) {
      for (let i = 0; i < 3; i++) {
        const c = this._box(x + i * 0.75, z + (i % 2) * 0.48, 0.7, 0.65, 0.7, i === 1 ? 0x5c422f : 0x36383a);
        c.rotation.y = i * 0.37;
      }
    }
  }

  _buildCurbs(){
    for(const z of [32,80,128])for(const side of [-1,1]){
      for(let x=42;x<120;x+=6){
        this._box(x,z+side*5,5.7,.18,.45,0x8b8e85,this._groundY(x,z+side*5,.09));
        const slab=this._box(x,z+side*5.8,5.8,.06,1.2,0x60686b,this._groundY(x,z+side*5.8,.03));
        slab.receiveShadow=true;
      }
    }
    for(const [x,z]of[[65,86],[95,74],[65,122],[95,38]]){
      this._box(x,z,1.1,.6,.7,0x626c68);this._box(x+.3,z,.65,.2,.65,0x2d3739,this._groundY(x,z,.75));
    }
  }

  _enableCutaway(material){
    if(material.transparent)return;
    const cut=this.cutaway;
    material.onBeforeCompile=shader=>{
      shader.uniforms.cutScreen=cut.screen;shader.uniforms.cutRadius=cut.radius;shader.uniforms.cutDistance=cut.distance;
      shader.vertexShader='varying vec3 vCutWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vCutWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
      shader.fragmentShader='uniform vec2 cutScreen;uniform float cutRadius;uniform float cutDistance;varying vec3 vCutWorld;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(length(gl_FragCoord.xy-cutScreen)<cutRadius && length(vCutWorld-cameraPosition)<cutDistance-.35)discard;');
    };
    material.customProgramCacheKey=()=> 'ash-city-cutaway-v1';
  }

  updateFocus(hero,camera,renderer){
    if(hero.isDead){this.cutaway.radius.value=0;return;}
    const focus=this._focus||(this._focus=new THREE.Vector3());focus.copy(hero.position);focus.y+=1;
    this.cutaway.distance.value=focus.distanceTo(camera.position);focus.project(camera);
    this.cutaway.screen.value.set((focus.x*.5+.5)*renderer.domElement.width,(focus.y*.5+.5)*renderer.domElement.height);
    this.cutaway.radius.value=48*renderer.getPixelRatio();
  }

  _buildDistricts(){
    const patch=(x,z,w,d,color)=>{const mat=new THREE.MeshLambertMaterial({color,transparent:true,opacity:.68,depthWrite:false});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,this.heightmap.getHeightAt(x,z)+.025,z);this.decor.add(mesh);};
    const label=(x,z,text,color)=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#15232b';ctx.fillRect(0,0,512,128);ctx.strokeStyle=color;ctx.lineWidth=8;ctx.strokeRect(5,5,502,118);ctx.fillStyle=color;ctx.font='bold 54px Arial';ctx.textAlign='center';ctx.fillText(text,256,83);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(7,1.75),new THREE.MeshBasicMaterial({map:texture}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,this.heightmap.getHeightAt(x,z)+.045,z);this.decor.add(mesh);};
    patch(80,137,16,6,0x647a81);label(80,137,'EVAC / 01','#b9d5dc');
    patch(80,105,10,7,0x5f7563);label(80,110,'RELAY / 02','#b8d6b1');
    patch(80,16,9,10,0x555f70);label(80,23,'SIEGE / 03','#dfb57d');
    for(const x of[77,83])for(const z of[12,20]){const ring=new THREE.Mesh(new THREE.RingGeometry(.18,.3,12),new THREE.MeshBasicMaterial({color:0xe7b77b}));ring.rotation.x=-Math.PI/2;ring.position.set(x,this.heightmap.getHeightAt(x,z)+.05,z);this.decor.add(ring);}
  }

  _batchDecor(){
    this.decor.updateMatrixWorld(true);const groups=new globalThis.Map(),original=[];
    this.decor.traverse(mesh=>{if(!mesh.isMesh||Array.isArray(mesh.material))return;const m=mesh.material,key=[m.type,m.color?.getHex(),m.opacity,m.transparent,m.side,m.depthWrite,m.map?.uuid].join(':');if(!groups.has(key))groups.set(key,{material:m,geometries:[]});const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);groups.get(key).geometries.push(geometry);original.push(mesh);});
    const batch=new THREE.Group();batch.name='city-static-batches';
    for(const {material,geometries}of groups.values()){const geometry=mergeGeometries(geometries,false);for(const source of geometries)source.dispose();if(!geometry)throw new Error('City geometry could not be batched');geometry.computeBoundingSphere();const mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;this._enableCutaway(material);batch.add(mesh);}
    const kept=new Set([...groups.values()].map(g=>g.material));for(const mesh of original){mesh.geometry.dispose();if(!kept.has(mesh.material))mesh.material.dispose();}
    this.decor.clear();this.decor.add(batch);this.batchCount=batch.children.length;
  }

  _buildBarricades() {
    const barrier = (x, z, rot, glow = false) => {
      const g = new THREE.Group();
      g.position.set(x, this._groundY(x, z), z);
      g.rotation.y = rot;
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.55), new THREE.MeshLambertMaterial({ color: 0x657276 }));
      body.position.y = 0.48;
      body.castShadow = true;
      g.add(body);
      for (let i = -2; i <= 2; i++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.03), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x1d1d1d : 0xd25f22 }));
        stripe.position.set(i * 0.55, 0.54, 0.30);
        stripe.rotation.z = -0.45;
        g.add(stripe);
      }
      if (glow) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0x36c7ff }));
        lamp.position.set(0, 0.85, 0.32);
        g.add(lamp);
      }
      this.decor.add(g);
    };
    barrier(58, 87, 0.08, false);
    barrier(102, 73, 0.08, false);
    barrier(80, 111, Math.PI / 2, true);
    barrier(80, 49, Math.PI / 2, false);
  }
}
