import * as THREE from 'three';
import {GLTFLoader} from '../../vendor/loaders/GLTFLoader.js';
import {clone} from '../../vendor/utils/SkeletonUtils.js';

const cache=new Map();
const files=['swat','soldier-female','scifi-female','blaster-a','blaster-e','blaster-j','blaster-r'];
const accents={striker:0x7d8b87,bulwark:0x8ba6b6,flatline:0xb0c9b6,kael:0x8f979d,rin:0xacb8bd,kenta:0x6a7583,weaver:0x8eaa8d,atlas:0x8a999e};
export class ModelLibrary {
  static async preload(){
    const loader=new GLTFLoader();const results=await Promise.allSettled(files.map(async file=>{const gltf=await loader.loadAsync('/assets/models/'+file+'.glb');gltf.scene.traverse(o=>{if(o.geometry)o.geometry.userData.shared=true;});cache.set(file,gltf);}));
    const failures=results.flatMap((r,i)=>r.status==='rejected'?[files[i]]:[]);if(failures.length)console.warn('Optional models unavailable:',failures.join(', '));return failures;
  }
  static get available(){return [...cache.keys()];}
  static attach(hero){
    const key=hero.id==='rin'?'soldier-female':hero.id==='weaver'?'scifi-female':'swat';
    const asset=cache.get(key);if(!asset)return null;
    hero._body.visible=false;
    const rig=new THREE.Group(),body=clone(asset.scene);rig.name='animated-sentinel';rig.add(body);hero.mesh.add(rig);
    body.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(body),size=box.getSize(new THREE.Vector3()),height=1.9;
    const scale=height/Math.max(.01,size.y);body.scale.multiplyScalar(scale);body.position.y-=box.min.y*scale;body.position.x-=(box.min.x+box.max.x)*.5*scale;body.position.z-=(box.min.z+box.max.z)*.5*scale;
    const ownedMaterials=new Set();
    body.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;const tint=m=>{const material=m.clone();material.roughness=.82;material.metalness=.08;if(!/skin|hair|visor/i.test(m.name)){material.color.lerp(new THREE.Color(accents[hero.id]??0x89979c),hero.id==='flatline'?.78:.4);}ownedMaterials.add(material);return material;};o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material);});
    const ring=new THREE.Mesh(new THREE.RingGeometry(.58,.66,32),new THREE.MeshBasicMaterial({color:0x59b7da,transparent:true,opacity:.75,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.035;hero.mesh.add(ring);hero._selectorRing=ring;
    // Weapon is parented to the hand rig; its size is normalized independently.
    const right=body.getObjectByName('WristR')||body.getObjectByName('Wrist.R')||body.getObjectByName('HandR')||body.getObjectByName('LowerArmR');
    const ranged=['ranger','woodsman','support'].includes(hero.role);
    if(ranged&&right){const gunAsset=cache.get(hero.role==='woodsman'?'blaster-j':hero.role==='support'?'blaster-e':'blaster-a');if(gunAsset){const holder=new THREE.Group(),gun=clone(gunAsset.scene);gun.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.roughness=.8;o.material.metalness=.1;o.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.1)*vec3(.65,.7,.72);');};}});holder.name='weapon-mount';holder.add(gun);const bounds=new THREE.Box3().setFromObject(gun),extent=bounds.getSize(new THREE.Vector3());const length=hero.role==='support'?.62:.95;const weaponScale=length/Math.max(extent.x,extent.y,extent.z);gun.scale.setScalar(weaponScale);const center=bounds.getCenter(new THREE.Vector3());gun.position.copy(center).multiplyScalar(-weaponScale);gun.rotation.y=Math.PI;body.updateMatrixWorld(true);const boneScale=right.getWorldScale(new THREE.Vector3());holder.scale.setScalar(1/Math.max(.00001,boneScale.x));holder.rotation.set(Math.PI/2,0,Math.PI/2);right.add(holder);}}
    if(!ranged){const hand=right||rig;const blade=new THREE.Mesh(new THREE.BoxGeometry(.07,hero.role==='tank'?1.05:.9,.14),new THREE.MeshStandardMaterial({color:0xa3b4bb,roughness:.35,metalness:.5}));const holder=new THREE.Group();holder.name='weapon-mount';holder.add(blade);blade.position.y=.42;body.updateMatrixWorld(true);const boneScale=hand.getWorldScale(new THREE.Vector3());holder.scale.setScalar(1/Math.max(.00001,boneScale.x));holder.rotation.z=Math.PI/2;hand.add(holder);}
    const armor=new THREE.MeshLambertMaterial({color:hero.role==='support'?0xc4d4ca:0x627783});
    const dark=new THREE.MeshLambertMaterial({color:0x293a44});
    const add=(w,h,d,x,y,z,mat)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);rig.add(mesh);return mesh;};
    if(hero.role==='tank'){
      for(const side of[-1,1]){const plate=new THREE.Mesh(new THREE.CylinderGeometry(.25,.29,.38,6),armor);plate.rotation.z=Math.PI/2;plate.position.set(side*.4,1.43,0);rig.add(plate);}
      add(.65,.58,.25,0,1.23,-.17,armor);add(.48,.76,.28,0,1.15,.21,dark);rig.scale.set(1.22,1.1,1.2);
    }else if(hero.role==='support'){
      add(.42,.72,.34,0,1.2,-.26,armor);const light=new THREE.MeshBasicMaterial({color:0x8ad9ac});add(.3,.08,.025,0,1.25,-.44,light);add(.08,.3,.025,0,1.25,-.445,light);rig.scale.set(.95,1.04,.95);
    }else if(hero.id==='striker'){
      add(.44,.48,.18,0,1.23,-.2,dark);add(.22,.12,.12,-.2,1.1,.14,armor);
    }
    const mixer=new THREE.AnimationMixer(body),clips=new Map();
    for(const c of asset.animations){const clip=c.clone();clip.name=c.name.split('|').pop();
      // Remove horizontal root translation; world movement comes from game rules.
      for(const track of clip.tracks)if(/Hips\.position$/.test(track.name)){const x=track.values[0],z=track.values[2];for(let i=0;i<track.values.length;i+=3){track.values[i]=x;track.values[i+2]=z;}}
      clips.set(clip.name,mixer.clipAction(clip));
    }
    let current=null,state='',actionTimer=0,dead=false,last=new THREE.Vector3().copy(hero.position);
    const play=(name,once=false)=>{const action=clips.get(name)||clips.get('Idle');if(!action||current===action)return;action.reset();action.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);action.clampWhenFinished=once;action.enabled=true;action.setEffectiveWeight(1);action.play();if(current)current.crossFadeTo(action,.13,false);current=action;state=name;};
    play(ranged?'Idle_Gun':'Idle_Sword');
    return {
      rig,body,mixer,clips,
      muzzle(){const mount=body.getObjectByName('weapon-mount');if(!mount)return null;body.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(mount),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());return center.addScaledVector(hero._facing,Math.max(size.x,size.z)*.38);},
      get state(){return state;},
      update(dt){const travel=hero.position.distanceTo(last),moving=travel>.0028;last.copy(hero.position);if(current&&state.startsWith('Run'))current.setEffectiveTimeScale(Math.max(.4,Math.min(1.6,travel/Math.max(dt,.001)/(hero.data.stats.moveSpeed||6))));actionTimer=Math.max(0,actionTimer-dt);if(!dead&&!actionTimer)play(moving?(ranged?'Run_Shoot':'Run'):(ranged?'Idle_Gun_Pointing':'Idle_Sword'));mixer.update(dt);},
      cast(slot,ability){if(dead)return;if(ability.template==='dash'){play('Roll',true);actionTimer=.5;}else if(slot==='lmb'){play(ranged?'Gun_Shoot':'Sword_Slash',true);actionTimer=.22;}else{play('Interact',true);actionTimer=.28;}},
      die(){dead=true;play('Death',true);},
      respawn(){dead=false;actionTimer=0;last.copy(hero.position);play(ranged?'Idle_Gun':'Idle_Sword');},
      dispose(){mixer.stopAllAction();mixer.uncacheRoot(body);}
    };
  }
}
